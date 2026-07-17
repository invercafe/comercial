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
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || !canApprove(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const contract = await prisma.contract.findUnique({
    where: { id },
    include: { client: true },
  });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }
  if (contract.approvalStatus !== "PENDIENTE") {
    return NextResponse.json(
      { error: "Este contrato ya fue resuelto" },
      { status: 409 }
    );
  }

  const { decision, comment } = parsed.data;

  // Los contratos de precio fijo no requieren fijaciones: quedan fijados de
  // una vez. Los diferenciales dependen de sus fijaciones ya existentes
  // (pueden venir de una edición previa), así que se recalculan en vez de
  // asumir que no hay ninguna todavía.
  const newStatus =
    decision === "APROBADO" && contract.priceType === "FIJO" ? "FIJADO" : contract.status;

  const updated = await prisma.contract.update({
    where: { id },
    data: {
      approvalStatus: decision,
      approvedById: session.user.id,
      approvedAt: new Date(),
      approvalComment: comment,
      status: newStatus,
    },
  });

  if (decision === "APROBADO" && contract.priceType === "DIFERENCIAL") {
    await recomputeContractStatus(id);
  }

  await notifyClient(
    contract.client.contact,
    decision === "APROBADO"
      ? `Tu contrato ${contract.contractNumber} fue aprobado`
      : `Tu contrato ${contract.contractNumber} fue rechazado`,
    decision === "APROBADO"
      ? `El contrato ${contract.contractNumber} fue aprobado.`
      : `El contrato ${contract.contractNumber} fue rechazado.${comment ? ` Motivo: ${comment}` : ""}`
  );

  return NextResponse.json(updated);
}
