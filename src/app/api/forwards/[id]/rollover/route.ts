import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";

const rolloverSchema = z.object({
  closingRate: z.coerce.number().positive(),
  rolloverDate: z.string().min(1),
  bank: z.string().min(1),
  referenceNumber: z.string().optional(),
  deliveryType: z.enum(["DELIVERY", "NON_DELIVERY"]),
  tradeDate: z.string().min(1),
  maturityDate: z.string().min(1),
  notionalUsd: z.coerce.number().positive(),
  spotRate: z.coerce.number().positive(),
  forwardPoints: z.coerce.number(),
  allInRate: z.coerce.number().positive(),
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
  const parsed = rolloverSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const forward = await prisma.forward.findUnique({
    where: { id },
    include: { fixation: { include: { contract: true } } },
  });
  if (!forward) {
    return NextResponse.json({ error: "Forward no encontrado" }, { status: 404 });
  }
  if (forward.status !== "ACTIVO") {
    return NextResponse.json(
      { error: "Solo se puede hacer rollover de un forward activo" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  await prisma.$transaction([
    prisma.forward.update({
      where: { id },
      data: {
        status: "ROLLOVER",
        settlementDate: new Date(data.rolloverDate),
        settlementRate: data.closingRate,
      },
    }),
    prisma.forward.create({
      data: {
        fixationId: forward.fixationId,
        previousForwardId: forward.id,
        bank: data.bank,
        referenceNumber: data.referenceNumber,
        deliveryType: data.deliveryType,
        tradeDate: new Date(data.tradeDate),
        maturityDate: new Date(data.maturityDate),
        notionalUsd: data.notionalUsd,
        spotRate: data.spotRate,
        forwardPoints: data.forwardPoints,
        allInRate: data.allInRate,
        notes: data.notes,
        createdById: session.user.id,
      },
    }),
  ]);

  await notifyInternalTeam(
    `Rollover de forward: ${forward.fixation.contract.contractNumber}`,
    `Se cerró el forward con ${forward.bank} a ${data.closingRate} y se abrió uno nuevo con ${data.bank} (USD ${data.notionalUsd.toLocaleString()} a ${data.allInRate}, vencimiento ${data.maturityDate}) sobre el contrato ${forward.fixation.contract.contractNumber}.`
  );

  return NextResponse.json({ ok: true }, { status: 201 });
}
