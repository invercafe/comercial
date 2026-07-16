import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const pssSchema = z.object({
  pssSentDate: z.string().min(1).optional(),
  pssApprovalStatus: z.enum(["APROBADO", "RECHAZADO"]).nullable().optional(),
});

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
  const parsed = pssSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const contract = await prisma.contract.findUnique({ where: { id } });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }

  const updated = await prisma.contract.update({
    where: { id },
    data: {
      pssSentDate:
        parsed.data.pssSentDate !== undefined
          ? new Date(parsed.data.pssSentDate)
          : undefined,
      pssApprovalStatus:
        parsed.data.pssApprovalStatus !== undefined
          ? parsed.data.pssApprovalStatus
          : undefined,
    },
  });

  return NextResponse.json(updated);
}
