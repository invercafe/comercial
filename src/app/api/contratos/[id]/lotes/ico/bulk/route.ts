import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCoffeeYear, formatIcoLotNumber } from "@/lib/coffee-year";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const bulkIcoSchema = z.object({
  lotIds: z.array(z.string().min(1)).min(1),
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
  const parsed = bulkIcoSchema.safeParse(body);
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

  const lots = await prisma.contractLot.findMany({
    where: { id: { in: parsed.data.lotIds }, contractId: id },
    orderBy: { lotNumber: "asc" },
  });

  const skipped: { lotId: string; reason: string }[] = [];
  const assignable = lots.filter((lot) => {
    if (lot.type !== "FISICO") {
      skipped.push({ lotId: lot.id, reason: "Los lotes adicionales no llevan número ICO" });
      return false;
    }
    if (lot.icoLotNumber) {
      skipped.push({ lotId: lot.id, reason: "Ya tiene número ICO asignado" });
      return false;
    }
    return true;
  });

  if (assignable.length === 0) {
    return NextResponse.json({ applied: 0, skipped });
  }

  const coffeeYear = getCoffeeYear();
  const usedRows = await prisma.contractLot.findMany({
    where: { icoCoffeeYear: coffeeYear, icoLotNumber: { not: null } },
    select: { icoLotNumber: true },
  });
  const used = new Set(usedRows.map((r) => r.icoLotNumber));

  const assignments: { lotId: string; icoLotNumber: string }[] = [];
  let candidate = 1;
  for (const lot of assignable) {
    let icoLotNumber = formatIcoLotNumber(candidate);
    while (used.has(icoLotNumber)) {
      candidate++;
      icoLotNumber = formatIcoLotNumber(candidate);
    }
    used.add(icoLotNumber);
    assignments.push({ lotId: lot.id, icoLotNumber });
    candidate++;
  }

  await prisma.$transaction(
    assignments.map((a) =>
      prisma.contractLot.update({
        where: { id: a.lotId },
        data: { icoLotNumber: a.icoLotNumber, icoCoffeeYear: coffeeYear },
      })
    )
  );

  return NextResponse.json({ applied: assignments.length, assignments, skipped });
}
