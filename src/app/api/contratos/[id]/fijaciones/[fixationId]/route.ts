import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { recomputeContractStatus } from "@/lib/contracts";
import { hasAtMostTwoDecimals } from "@/lib/contract-calculations";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const updateFixationSchema = z.object({
  fixedPrice: z.coerce
    .number()
    .positive()
    .refine(hasAtMostTwoDecimals, "El precio debe tener el formato 000.00 (máximo 2 decimales)"),
  fixedDate: z.string().min(1),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; fixationId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, fixationId } = await params;
  const body = await req.json();
  const parsed = updateFixationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const fixation = await prisma.fixation.findUnique({
    where: { id: fixationId },
    include: { contract: true },
  });
  if (!fixation || fixation.contractId !== id) {
    return NextResponse.json({ error: "Fijación no encontrada" }, { status: 404 });
  }
  if (isContractVoided(fixation.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }
  if (fixation.approvalStatus === "RECHAZADO") {
    return NextResponse.json(
      { error: "Esta fijación fue rechazada; registra una nueva en su lugar" },
      { status: 400 }
    );
  }

  await prisma.fixation.update({
    where: { id: fixationId },
    data: {
      fixedPrice: parsed.data.fixedPrice,
      fixedDate: new Date(parsed.data.fixedDate),
    },
  });

  await recomputeContractStatus(id);

  await notifyInternalTeam(
    `Fijación editada: ${fixation.contract.contractNumber}`,
    `Se editó una fijación a ${parsed.data.fixedPrice} usd cents/lb sobre el contrato ${fixation.contract.contractNumber}.`
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; fixationId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, fixationId } = await params;
  const fixation = await prisma.fixation.findUnique({
    where: { id: fixationId },
    include: { contract: true },
  });
  if (!fixation || fixation.contractId !== id) {
    return NextResponse.json({ error: "Fijación no encontrada" }, { status: 404 });
  }
  if (isContractVoided(fixation.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  await prisma.fixation.delete({ where: { id: fixationId } });

  await recomputeContractStatus(id);

  await notifyInternalTeam(
    `Fijación borrada: ${fixation.contract.contractNumber}`,
    `Se borró una fijación de ${fixation.fixedQuantity} unidades sobre el contrato ${fixation.contract.contractNumber}; el lote vuelve a estar sin fijar.`
  );

  return NextResponse.json({ ok: true });
}
