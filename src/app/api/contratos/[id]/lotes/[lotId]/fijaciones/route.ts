import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";

const createLotFixationSchema = z.object({
  fixedPrice: z.coerce.number().positive(),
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
  if (contract.approvalStatus !== "APROBADO") {
    return NextResponse.json(
      { error: "El contrato debe estar aprobado antes de registrar fijaciones" },
      { status: 400 }
    );
  }

  const lot = await prisma.contractLot.findUnique({
    where: { id: lotId },
    include: { fixations: true },
  });
  if (!lot || lot.contractId !== id) {
    return NextResponse.json({ error: "Lote no encontrado" }, { status: 404 });
  }

  const hasActiveFixation = lot.fixations.some(
    (f) => f.approvalStatus === "PENDIENTE" || f.approvalStatus === "APROBADO"
  );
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
      approvalStatus: "PENDIENTE",
      createdById: session.user.id,
    },
  });

  await notifyInternalTeam(
    `Nueva fijación pendiente de aprobación: ${contract.contractNumber} (lote ${lot.lotNumber})`,
    `Se registró una fijación de ${parsed.data.fixedPrice} usd cents/lb para el lote ${lot.lotNumber} del contrato ${contract.contractNumber} y está pendiente de aprobación.`
  );

  return NextResponse.json(fixation, { status: 201 });
}
