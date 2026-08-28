import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseChatMessages, type ParsedItem } from "@/lib/anthropic";
import { DEMO_ITEMS } from "@/lib/chat-import-demo";
import { LIST_CATEGORIES } from "@/lib/list-categories";
import { getShippingMonths } from "@/lib/shipping-months";
import { getFuturePositions } from "@/lib/futures";

const bodySchema = z.object({ text: z.string().min(1) });

export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Contratos diferenciales con lotes físicos todavía sin fijación vigente —
  // candidatos para saber a qué contrato aplica un mensaje de fijación.
  const contractsWithOpenLots = await prisma.contract.findMany({
    where: {
      priceType: "DIFERENCIAL",
      lots: {
        some: {
          type: "FISICO",
          fixations: { none: { approvalStatus: { not: "RECHAZADO" } } },
        },
      },
    },
    include: {
      lots: {
        where: {
          type: "FISICO",
          fixations: { none: { approvalStatus: { not: "RECHAZADO" } } },
        },
        orderBy: { lotNumber: "asc" },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  const openPositions = contractsWithOpenLots.map((c) => ({
    contractNumber: c.contractNumber,
    client: c.client,
    unfixedLotCount: c.lots.length,
  }));

  const recentContractsRaw = await prisma.contract.findMany({
    orderBy: { contractDate: "desc" },
    take: 30,
    select: {
      client: true,
      quality: true,
      port: true,
      broker: true,
      packingType: true,
      kgPerUnit: true,
    },
  });
  const recentByClient = new Map<string, (typeof recentContractsRaw)[number]>();
  for (const c of recentContractsRaw) {
    if (!recentByClient.has(c.client)) recentByClient.set(c.client, c);
  }

  const listOptionRows = await prisma.listOption.findMany({
    where: { active: true, category: { in: LIST_CATEGORIES.map((c) => c.category) } },
  });
  const listOptions: Record<string, string[]> = {};
  for (const cat of LIST_CATEGORIES) {
    listOptions[cat.category] = listOptionRows
      .filter((o) => o.category === cat.category)
      .map((o) => o.value);
  }

  const today = new Date();
  // Sin ANTHROPIC_API_KEY todavía no se puede llamar a la IA de verdad — se
  // usa un set fijo de ejemplos (mismo formato de respuesta) para poder
  // demostrar y probar el resto del flujo mientras se configura la key. La
  // resolución de candidatos de abajo corre igual contra la base real.
  const demo = !process.env.ANTHROPIC_API_KEY;
  let items: ParsedItem[];
  if (demo) {
    items = DEMO_ITEMS;
  } else {
    try {
      items = await parseChatMessages(parsed.data.text, {
        today: today.toISOString().slice(0, 10),
        openPositions,
        recentContracts: Array.from(recentByClient.values()),
        listOptions,
        shippingMonths: getShippingMonths(today).map((m) => m.value),
        futurePositions: getFuturePositions(today).map((p) => p.value),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo interpretar el chat";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  // Resuelve del lado del servidor los candidatos reales de contrato/lote
  // para cada FIJACION — nunca se confía en un ID que la IA pueda inventar,
  // solo en el número de contrato o el nombre de comprador como pista.
  const resolvedItems = items.map((item) => {
    if (item.type !== "FIJACION" || !item.fijacion) return item;

    const suggestedNumber = item.fijacion.suggestedContractNumber;
    const buyerGuess = item.fijacion.buyerGuess;

    const exact = contractsWithOpenLots.filter(
      (c) => !!suggestedNumber && c.contractNumber === suggestedNumber
    );
    const partial = contractsWithOpenLots.filter(
      (c) =>
        !exact.includes(c) &&
        !!buyerGuess &&
        c.client.toLowerCase().includes(buyerGuess.toLowerCase())
    );

    const candidates = [...exact, ...partial].slice(0, 5).map((c) => ({
      contractId: c.id,
      contractNumber: c.contractNumber,
      client: c.client,
      unfixedLots: c.lots.map((l) => ({
        id: l.id,
        lotNumber: l.lotNumber,
        icoLotNumber: l.icoLotNumber,
      })),
    }));

    return { ...item, fijacion: { ...item.fijacion, candidates } };
  });

  return NextResponse.json({ items: resolvedItems, demo });
}
