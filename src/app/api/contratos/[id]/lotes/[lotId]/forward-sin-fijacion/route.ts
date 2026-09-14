import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const createForwardSchema = z.object({
  bank: z.string().min(1),
  referenceNumber: z.string().optional(),
  deliveryType: z.enum(["DELIVERY", "NON_DELIVERY"]),
  tradeDate: z.string().min(1),
  maturityDate: z.string().min(1),
  estimatedNyPrice: z.coerce.number().positive(),
  notionalUsd: z.coerce.number().positive(),
  spotRate: z.coerce.number().positive(),
  forwardPoints: z.coerce.number(),
  allInRate: z.coerce.number().positive(),
  notes: z.string().optional(),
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
  const parsed = createForwardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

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
  if (lot.type !== "FISICO") {
    return NextResponse.json(
      { error: "Los lotes adicionales no llevan forward" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  await prisma.forward.create({
    data: {
      lotId,
      estimatedNyPrice: data.estimatedNyPrice,
      bank: data.bank,
      referenceNumber: data.referenceNumber,
      deliveryType: data.deliveryType,
      tradeDate: new Date(data.tradeDate),
      maturityDate: new Date(data.maturityDate),
      notionalUsd: data.notionalUsd,
      spotRate: data.spotRate,
      forwardPoints: data.forwardPoints,
      allInRate: data.allInRate,
      notes: data.notes,
      createdById: session.user.id,
    },
  });

  await notifyInternalTeam(
    `Forward sin fijación registrado: ${lot.contract.contractNumber}`,
    `Se registró un forward de USD ${data.notionalUsd.toLocaleString()} a ${data.allInRate} con ${data.bank} sobre el lote #${lot.lotNumber} del contrato ${lot.contract.contractNumber}, usando un estimado de mercado NY de ${data.estimatedNyPrice} (todavía sin fijación real).`
  );

  if (!lot.icoLotNumber) {
    await notifyInternalTeam(
      `Falta asignar Nº ICO: ${lot.contract.contractNumber} lote #${lot.lotNumber}`,
      `El lote #${lot.lotNumber} del contrato ${lot.contract.contractNumber} tiene un forward registrado sin fijación y todavía no tiene número ICO asignado. Asígnalo aquí: /contratos/${lot.contract.id}`
    );
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
