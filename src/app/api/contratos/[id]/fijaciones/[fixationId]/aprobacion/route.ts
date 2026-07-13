import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canApprove } from "@/lib/permissions";
import { notifyClient } from "@/lib/notifications";
import { recomputeContractStatus } from "@/lib/contracts";

const decisionSchema = z.object({
  decision: z.enum(["APROBADO", "RECHAZADO"]),
  comment: z.string().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; fixationId: string }> }
) {
  const session = await auth();
  if (!session || !canApprove(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const { id, fixationId } = await params;
  const body = await req.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const fixation = await prisma.fixation.findUnique({
    where: { id: fixationId },
    include: { contract: { include: { client: true } } },
  });
  if (!fixation || fixation.contractId !== id) {
    return NextResponse.json({ error: "Fijación no encontrada" }, { status: 404 });
  }
  if (fixation.approvalStatus !== "PENDIENTE") {
    return NextResponse.json(
      { error: "Esta fijación ya fue resuelta" },
      { status: 409 }
    );
  }

  const { decision, comment } = parsed.data;

  await prisma.fixation.update({
    where: { id: fixationId },
    data: {
      approvalStatus: decision,
      approvedById: session.user.id,
      approvedAt: new Date(),
      approvalComment: comment,
    },
  });

  if (decision === "APROBADO") {
    await recomputeContractStatus(id);
  }

  const contract = fixation.contract;
  await notifyClient(
    contract.client.contact,
    decision === "APROBADO"
      ? `Fijación aprobada en tu contrato ${contract.contractNumber}`
      : `Fijación rechazada en tu contrato ${contract.contractNumber}`,
    decision === "APROBADO"
      ? `Se aprobó la fijación de ${fixation.fixedQuantity} ${contract.unit} a ${fixation.fixedPrice} ${contract.currency} sobre el contrato ${contract.contractNumber}.`
      : `Se rechazó la fijación de ${fixation.fixedQuantity} ${contract.unit} sobre el contrato ${contract.contractNumber}.${comment ? ` Motivo: ${comment}` : ""}`
  );

  return NextResponse.json({ ok: true });
}
