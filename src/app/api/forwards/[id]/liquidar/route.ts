import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";

const liquidarSchema = z.object({
  settlementDate: z.string().min(1),
  settlementRate: z.preprocess(
    (v) => (v === "" || v === undefined ? undefined : v),
    z.coerce.number().positive().optional()
  ),
  notes: z.string().optional(),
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
  const parsed = liquidarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const forward = await prisma.forward.findUnique({
    where: { id },
    include: {
      fixation: { include: { contract: true } },
      lot: { include: { contract: true } },
    },
  });
  if (!forward) {
    return NextResponse.json({ error: "Forward no encontrado" }, { status: 404 });
  }
  if (forward.status !== "ACTIVO") {
    return NextResponse.json(
      { error: "Solo se puede liquidar un forward activo" },
      { status: 400 }
    );
  }

  const contract = forward.fixation?.contract ?? forward.lot?.contract;
  if (!contract) {
    return NextResponse.json({ error: "No se pudo determinar el contrato" }, { status: 400 });
  }

  const data = parsed.data;
  await prisma.forward.update({
    where: { id },
    data: {
      status: "LIQUIDADO",
      settlementDate: new Date(data.settlementDate),
      settlementRate: data.settlementRate,
      notes: data.notes ?? forward.notes,
    },
  });

  const anticipado = new Date(data.settlementDate) < forward.maturityDate;
  await notifyInternalTeam(
    `Forward liquidado${anticipado ? " (anticipado)" : ""}: ${contract.contractNumber}`,
    `Se liquidó el forward con ${forward.bank} (USD ${forward.notionalUsd.toLocaleString()}) sobre el contrato ${contract.contractNumber}${anticipado ? ", antes de su vencimiento" : ""}.`
  );

  return NextResponse.json({ ok: true });
}
