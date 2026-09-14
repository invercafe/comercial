import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CONTAINER_KG_LIMITS } from "@/lib/contract-calculations";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const distributionSchema = z.object({
  lots: z
    .array(
      z.object({
        lotId: z.string().optional(),
        unidades: z.coerce.number().positive(),
        containerSize: z.string().optional(),
        port: z.string().optional(),
      })
    )
    .min(1),
  removedLotIds: z.array(z.string()).optional(),
});

/**
 * Redistributes a contract's FISICO lots — sacos, container size, and
 * destination port per lot — since the same total quantity can end up
 * split across containers of different sizes and destinations. Existing
 * lots can be removed via `removedLotIds`, but only if nothing is tied to
 * them yet (no fixation, no ICO number, no PSS shipment history) — once
 * any of that exists, deleting the lot would orphan it, so the request is
 * rejected instead.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = distributionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const contract = await prisma.contract.findUnique({
    where: { id },
    include: {
      lots: {
        where: { type: "FISICO" },
        include: { fixations: true, pssShipments: true },
      },
    },
  });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }
  if (isContractVoided(contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  const lotsById = new Map(contract.lots.map((l) => [l.id, l]));
  for (const row of parsed.data.lots) {
    if (row.lotId && !lotsById.has(row.lotId)) {
      return NextResponse.json(
        { error: "Uno de los lotes no pertenece a este contrato" },
        { status: 400 }
      );
    }
  }

  const removedLotIds = parsed.data.removedLotIds ?? [];
  for (const lotId of removedLotIds) {
    const lot = lotsById.get(lotId);
    if (!lot) {
      return NextResponse.json(
        { error: "Uno de los lotes a eliminar no pertenece a este contrato" },
        { status: 400 }
      );
    }
    if (lot.fixations.length > 0 || lot.pssShipments.length > 0 || lot.icoLotNumber) {
      return NextResponse.json(
        {
          error: `El lote #${lot.lotNumber} ya tiene fijación, número ICO o historial de PSS asociado y no se puede eliminar.`,
        },
        { status: 400 }
      );
    }
  }

  const total = parsed.data.lots.reduce((sum, row) => sum + row.unidades, 0);
  if (Math.abs(total - contract.quantity) > 1e-6) {
    return NextResponse.json(
      {
        error: `La suma de los lotes (${total}) debe ser igual a la cantidad del contrato (${contract.quantity}).`,
      },
      { status: 400 }
    );
  }

  for (const row of parsed.data.lots) {
    const limit = row.containerSize ? CONTAINER_KG_LIMITS[row.containerSize] : undefined;
    if (limit) {
      const kg = row.unidades * contract.kgPerUnit;
      if (kg > limit) {
        const label = row.lotId ? `#${lotsById.get(row.lotId)?.lotNumber}` : "nuevo";
        return NextResponse.json(
          {
            error: `El lote ${label} pesa ${kg.toFixed(0)} kg, por encima del límite de ${limit} kg para un contenedor de ${row.containerSize} pies.`,
          },
          { status: 400 }
        );
      }
    }
  }

  let nextNumber = Math.max(0, ...contract.lots.map((l) => l.lotNumber)) + 1;

  await prisma.$transaction([
    ...removedLotIds.map((lotId) => prisma.contractLot.delete({ where: { id: lotId } })),
    ...parsed.data.lots.map((row) =>
      row.lotId
        ? prisma.contractLot.update({
            where: { id: row.lotId },
            data: {
              unidades: row.unidades,
              containerSize: row.containerSize || null,
              port: row.port || null,
            },
          })
        : prisma.contractLot.create({
            data: {
              contractId: contract.id,
              lotNumber: nextNumber++,
              type: "FISICO",
              unidades: row.unidades,
              containerSize: row.containerSize || null,
              port: row.port || null,
            },
          })
    ),
  ]);

  const updatedLots = await prisma.contractLot.findMany({
    where: { contractId: contract.id },
    orderBy: { lotNumber: "asc" },
  });

  return NextResponse.json(updatedLots);
}
