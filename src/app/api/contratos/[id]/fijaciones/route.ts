import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
    include: { fixations: true },
  });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }

  const alreadyFixed = contract.fixations.reduce((sum, f) => sum + f.fixedQuantity, 0);
  const remaining = contract.quantity - alreadyFixed;

  if (parsed.data.fixedQuantity > remaining + 1e-6) {
    return NextResponse.json(
      { error: `La cantidad excede lo pendiente por fijar (${remaining} ${contract.unit})` },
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
      createdById: session.user.id,
    },
  });

  const newTotalFixed = alreadyFixed + parsed.data.fixedQuantity;
  const newStatus =
    newTotalFixed >= contract.quantity - 1e-6
      ? "FIJADO"
      : newTotalFixed > 0
        ? "FIJADO_PARCIAL"
        : "PENDIENTE_FIJACION";

  await prisma.contract.update({
    where: { id },
    data: { status: newStatus },
  });

  return NextResponse.json(fixation, { status: 201 });
}
