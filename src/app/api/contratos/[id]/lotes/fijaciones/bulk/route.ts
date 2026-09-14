import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { recomputeContractStatus } from "@/lib/contracts";
import { hasAtMostTwoDecimals } from "@/lib/contract-calculations";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const bulkFixationSchema = z.object({
  lotIds: z.array(z.string().min(1)).min(1),
  fixedPrice: z.coerce
    .number()
    .positive()
    .refine(hasAtMostTwoDecimals, "El precio debe tener el formato 000.00 (máximo 2 decimales)"),
  fixedDate: z.string().min(1),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = bulkFixationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { lotIds, fixedPrice, fixedDate } = parsed.data;

  const contract = await prisma.contract.findUnique({ where: { id } });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }
  if (isContractVoided(contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }
  if (contract.priceType !== "DIFERENCIAL") {
    return NextResponse.json(
      { error: "Solo los contratos con precio diferencial requieren fijaciones" },
      { status: 400 }
    );
  }

  const lots = await prisma.contractLot.findMany({
    where: { id: { in: lotIds }, contractId: id },
    include: { fixations: true },
  });

  const applied: string[] = [];
  const skipped: { lotId: string; reason: string }[] = [];

  for (const lot of lots) {
    const hasActiveFixation = lot.fixations.some((f) => f.approvalStatus !== "RECHAZADO");
    if (hasActiveFixation) {
      skipped.push({ lotId: lot.id, reason: "Ya tiene una fijación vigente" });
      continue;
    }
    await prisma.fixation.create({
      data: {
        contractId: id,
        lotId: lot.id,
        fixedQuantity: 1,
        fixedPrice,
        fixedDate: new Date(fixedDate),
        approvalStatus: "APROBADO",
        createdById: session.user.id,
      },
    });
    applied.push(lot.id);
  }

  if (applied.length > 0) {
    await recomputeContractStatus(id);
    await notifyInternalTeam(
      `Fijación masiva registrada: ${contract.contractNumber}`,
      `Se fijaron ${applied.length} lote(s) a ${fixedPrice} usd cents/lb sobre el contrato ${contract.contractNumber}.`
    );
  }

  return NextResponse.json({ applied: applied.length, skipped });
}
