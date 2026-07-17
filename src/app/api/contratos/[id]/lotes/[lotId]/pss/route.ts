import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const pssSchema = z.object({
  pssSentDate: z.string().min(1).optional(),
  pssDhlTracking: z.string().min(1).optional(),
  pssApprovalStatus: z.enum(["APROBADO", "RECHAZADO"]).nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; lotId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, lotId } = await params;
  const body = await req.json();
  const parsed = pssSchema.safeParse(body);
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
  if (lot.type !== "FISICO") {
    return NextResponse.json(
      { error: "Los lotes adicionales no tienen café físico y no requieren PSS" },
      { status: 400 }
    );
  }
  if (!lot.contract.pssRequired) {
    return NextResponse.json(
      { error: "Este contrato no requiere PSS" },
      { status: 400 }
    );
  }

  const updated = await prisma.contractLot.update({
    where: { id: lotId },
    data: {
      pssSentDate:
        parsed.data.pssSentDate !== undefined ? new Date(parsed.data.pssSentDate) : undefined,
      pssDhlTracking:
        parsed.data.pssDhlTracking !== undefined ? parsed.data.pssDhlTracking : undefined,
      pssApprovalStatus:
        parsed.data.pssApprovalStatus !== undefined ? parsed.data.pssApprovalStatus : undefined,
      pssApprovalDate:
        parsed.data.pssApprovalStatus !== undefined ? new Date() : undefined,
    },
  });

  return NextResponse.json(updated);
}
