import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";

const createFixationSchema = z.object({
  fixedQuantity: z.coerce.number().positive(),
  fixedPrice: z.coerce.number().positive(),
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
    include: { client: true, fixations: true },
  });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }

  if (contract.approvalStatus !== "APROBADO") {
    return NextResponse.json(
      { error: "El contrato debe estar aprobado antes de registrar fijaciones" },
      { status: 400 }
    );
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
      approvalStatus: "PENDIENTE",
      createdById: session.user.id,
    },
  });

  await notifyInternalTeam(
    `Nueva fijación pendiente de aprobación: ${contract.contractNumber}`,
    `Se registró una fijación de ${parsed.data.fixedQuantity} unidades a ${parsed.data.fixedPrice} usd cents/lb sobre el contrato ${contract.contractNumber} y está pendiente de aprobación.`
  );

  return NextResponse.json(fixation, { status: 201 });
}
