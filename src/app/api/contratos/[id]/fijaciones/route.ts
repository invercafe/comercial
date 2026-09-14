import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { recomputeContractStatus } from "@/lib/contracts";
import { hasAtMostTwoDecimals } from "@/lib/contract-calculations";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const createFixationSchema = z.object({
  fixedQuantity: z.coerce.number().positive(),
  fixedPrice: z.coerce
    .number()
    .positive()
    .refine(hasAtMostTwoDecimals, "El precio debe tener el formato 000.00 (máximo 2 decimales)"),
  fixedDate: z.string().min(1),
  notes: z.string().optional(),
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
  const parsed = createFixationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const contract = await prisma.contract.findUnique({
    where: { id },
    include: { fixations: true },
  });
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

  const committed = contract.fixations
    .filter((f) => f.approvalStatus !== "RECHAZADO")
    .reduce((sum, f) => sum + f.fixedQuantity, 0);
  const remaining = contract.quantity - committed;

  if (parsed.data.fixedQuantity > remaining + 1e-6) {
    return NextResponse.json(
      { error: `La cantidad excede lo pendiente por fijar (${remaining} unidades)` },
      { status: 400 }
    );
  }

  const fixation = await prisma.fixation.create({
    data: {
      contractId: id,
      fixedQuantity: parsed.data.fixedQuantity,
      fixedPrice: parsed.data.fixedPrice,
      fixedDate: new Date(parsed.data.fixedDate),
      notes: parsed.data.notes,
      approvalStatus: "APROBADO",
      createdById: session.user.id,
    },
  });

  await recomputeContractStatus(id);

  await notifyInternalTeam(
    `Nueva fijación registrada: ${contract.contractNumber}`,
    `Se registró una fijación de ${parsed.data.fixedQuantity} unidades a ${parsed.data.fixedPrice} usd cents/lb sobre el contrato ${contract.contractNumber}.`
  );

  return NextResponse.json(fixation, { status: 201 });
}
