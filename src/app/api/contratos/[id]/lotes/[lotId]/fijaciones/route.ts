import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { recomputeContractStatus } from "@/lib/contracts";
import { hasAtMostTwoDecimals } from "@/lib/contract-calculations";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const createLotFixationSchema = z.object({
  fixedPrice: z.coerce
    .number()
    .positive()
    .refine(hasAtMostTwoDecimals, "El precio debe tener el formato 000.00 (máximo 2 decimales)"),
  fixedDate: z.string().min(1),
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
  const parsed = createLotFixationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const contract = await prisma.contract.findUnique({ where: { id } });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }
  if (isContractVoided(contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  const lot = await prisma.contractLot.findUnique({
    where: { id: lotId },
    include: { fixations: true },
  });
  if (!lot || lot.contractId !== id) {
    return NextResponse.json({ error: "Lote no encontrado" }, { status: 404 });
  }

  const hasActiveFixation = lot.fixations.some((f) => f.approvalStatus !== "RECHAZADO");
  if (hasActiveFixation) {
    return NextResponse.json(
      { error: "Este lote ya tiene una fijación vigente" },
      { status: 409 }
    );
  }

  const fixation = await prisma.fixation.create({
    data: {
      contractId: id,
      lotId,
      fixedQuantity: 1,
      fixedPrice: parsed.data.fixedPrice,
      fixedDate: new Date(parsed.data.fixedDate),
      notes: parsed.data.notes,
      approvalStatus: "APROBADO",
      createdById: session.user.id,
    },
  });

  await recomputeContractStatus(id);

  await notifyInternalTeam(
    `Nueva fijación registrada: ${contract.contractNumber} (lote ${lot.lotNumber})`,
    `Se registró una fijación de ${parsed.data.fixedPrice} usd cents/lb para el lote ${lot.lotNumber} del contrato ${contract.contractNumber}.`
  );

  return NextResponse.json(fixation, { status: 201 });
}
