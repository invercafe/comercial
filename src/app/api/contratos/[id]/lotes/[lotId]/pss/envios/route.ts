import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const createShipmentSchema = z.object({
  sentDate: z.string().min(1),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; lotId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, lotId } = await params;
  const body = await req.json();
  const parsed = createShipmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const lot = await prisma.contractLot.findUnique({
    where: { id: lotId },
    include: {
      contract: true,
      pssShipments: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!lot || lot.contractId !== id) {
    return NextResponse.json({ error: "Lote no encontrado" }, { status: 404 });
  }
  if (isContractVoided(lot.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }
  if (lot.type !== "FISICO") {
    return NextResponse.json(
      { error: "Los lotes adicionales no tienen café físico y no requieren PSS" },
      { status: 400 }
    );
  }
  if (!lot.contract.pssRequired) {
    return NextResponse.json({ error: "Este contrato no requiere PSS" }, { status: 400 });
  }

  const activeShipments = lot.pssShipments.filter((s) => s.active);
  const latest = activeShipments[activeShipments.length - 1];
  if (latest && latest.approvalStatus !== "RECHAZADO") {
    return NextResponse.json(
      { error: "Ya hay un envío vigente para este lote" },
      { status: 409 }
    );
  }

  const shipment = await prisma.pssShipment.create({
    data: {
      lotId,
      sentDate: new Date(parsed.data.sentDate),
    },
  });

  return NextResponse.json(shipment, { status: 201 });
}

/**
 * Anula la gestión de PSS vigente del lote para volver a "Por enviar". No
 * borra nada: archiva (active: false) los envíos vigentes, que quedan
 * disponibles en el historial — la próxima gestión empieza desde cero.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; lotId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, lotId } = await params;
  const lot = await prisma.contractLot.findUnique({
    where: { id: lotId },
    include: { contract: true },
  });
  if (!lot || lot.contractId !== id) {
    return NextResponse.json({ error: "Lote no encontrado" }, { status: 404 });
  }
  if (isContractVoided(lot.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  await prisma.pssShipment.updateMany({
    where: { lotId, active: true },
    data: { active: false },
  });

  return NextResponse.json({ ok: true });
}
