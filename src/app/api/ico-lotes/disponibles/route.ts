import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCoffeeYear, formatIcoLotNumber } from "@/lib/coffee-year";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const coffeeYear = getCoffeeYear();

  const assigned = await prisma.contractLot.findMany({
    where: { icoCoffeeYear: coffeeYear, icoLotNumber: { not: null } },
    select: { icoLotNumber: true },
  });

  const usedNumbers = new Set(assigned.map((a) => a.icoLotNumber));
  const maxUsed = assigned.reduce((max, a) => {
    const n = Number(a.icoLotNumber);
    return n > max ? n : max;
  }, 0);

  const upperBound = Math.min(maxUsed + 1, 99999);
  const available: string[] = [];
  for (let i = 1; i <= upperBound; i++) {
    const formatted = formatIcoLotNumber(i);
    if (!usedNumbers.has(formatted)) available.push(formatted);
  }

  return NextResponse.json({ coffeeYear, available });
}
