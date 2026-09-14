import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const fechasSchema = z.object({
  fechaEnvioPuerto: z.string().nullable().optional(),
  fechaZarpe: z.string().nullable().optional(),
  fechaCierreDocumental: z.string().nullable().optional(),
});

/**
 * Las 3 fechas logísticas (envío a puerto, zarpe, cierre documental) son
 * campos manuales independientes del marcador de etapas — se editan aparte,
 * cualquier subconjunto, en cualquier momento.
 */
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
  const parsed = fechasSchema.safeParse(body);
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
  if (isContractVoided(lot.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  const data: Record<string, Date | null> = {};
  for (const key of ["fechaEnvioPuerto", "fechaZarpe", "fechaCierreDocumental"] as const) {
    if (key in parsed.data) {
      const value = parsed.data[key];
      data[key] = value ? new Date(value) : null;
    }
  }

  const updated = await prisma.contractLot.update({ where: { id: lotId }, data });
  return NextResponse.json(updated);
}
