import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCoffeeYear } from "@/lib/coffee-year";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const assignSchema = z.object({
  icoLotNumber: z.string().regex(/^\d{5}$/, "Debe ser un número de 5 dígitos"),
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
  const parsed = assignSchema.safeParse(body);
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
  if (lot.type !== "FISICO") {
    return NextResponse.json(
      { error: "Los lotes adicionales no tienen café físico y no llevan número ICO" },
      { status: 400 }
    );
  }

  const coffeeYear = getCoffeeYear();

  const existing = await prisma.contractLot.findUnique({
    where: {
      icoCoffeeYear_icoLotNumber: {
        icoCoffeeYear: coffeeYear,
        icoLotNumber: parsed.data.icoLotNumber,
      },
    },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Ese número ya está asignado a otro lote en este año cafetero" },
      { status: 409 }
    );
  }

  const updated = await prisma.contractLot.update({
    where: { id: lotId },
    data: { icoLotNumber: parsed.data.icoLotNumber, icoCoffeeYear: coffeeYear },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; lotId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, lotId } = await params;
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

  const updated = await prisma.contractLot.update({
    where: { id: lotId },
    data: { icoLotNumber: null, icoCoffeeYear: null },
  });

  return NextResponse.json(updated);
}
