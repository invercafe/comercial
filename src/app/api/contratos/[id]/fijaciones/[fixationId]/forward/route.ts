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
  notionalUsd: z.coerce.number().positive(),
  spotRate: z.coerce.number().positive(),
  forwardPoints: z.coerce.number(),
  allInRate: z.coerce.number().positive(),
  notes: z.string().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; fixationId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, fixationId } = await params;
  const body = await req.json();
  const parsed = createForwardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const fixation = await prisma.fixation.findUnique({
    where: { id: fixationId },
    include: { contract: true, forwards: true },
  });
  if (!fixation || fixation.contractId !== id) {
    return NextResponse.json({ error: "Fijación no encontrada" }, { status: 404 });
  }
  if (isContractVoided(fixation.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }
  if (fixation.forwards.length > 0) {
    return NextResponse.json(
      { error: "Esta fijación ya tiene un forward registrado" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  await prisma.forward.create({
    data: {
      fixationId,
      lotId: fixation.lotId,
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
    `Forward registrado: ${fixation.contract.contractNumber}`,
    `Se registró un forward de USD ${data.notionalUsd.toLocaleString()} a ${data.allInRate} con ${data.bank}, vencimiento ${data.maturityDate}, sobre el contrato ${fixation.contract.contractNumber}.`
  );

  return NextResponse.json({ ok: true }, { status: 201 });
}
