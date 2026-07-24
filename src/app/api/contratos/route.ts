import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { calculateContractTotals } from "@/lib/contract-calculations";

const createContractSchema = z
  .object({
    contractNumber: z.string().min(1),
    clientId: z.string().min(1).optional(),
    newClientName: z.string().min(1).optional(),
    contractDate: z.string().min(1),
    sellerRef: z.string().optional(),
    buyerRef: z.string().optional(),
    broker: z.string().optional(),
    brokerRef: z.string().optional(),
    quantity: z.coerce.number().positive(),
    kgPerUnit: z.coerce.number().positive(),
    packingType: z.string().optional(),
    additionalPacking: z.string().optional(),
    quality: z.string().optional(),
    cert: z.string().optional(),
    certGroup: z.string().optional(),
    shippingMonth: z.string().optional(),
    shippingHalf: z.string().optional(),
    port: z.string().optional(),
    priceType: z.enum(["FIJO", "DIFERENCIAL"]),
    price: z.coerce.number(),
    futurePosition: z.string().optional(),
    additionalLotsFx: z.coerce.number().optional(),
    unidadesPorContenedor: z.preprocess(
      (v) => (v === "" || v === undefined ? undefined : v),
      z.coerce.number().positive().optional()
    ),
    numeroLotesFisicos: z.preprocess(
      (v) => (v === "" || v === undefined ? undefined : v),
      z.coerce.number().int().positive().optional()
    ),
    pssRequired: z.boolean().optional(),
    pssGrams: z.preprocess(
      (v) => (v === "" || v === undefined ? undefined : v),
      z.coerce.number().positive().optional()
    ),
    pdfUrl: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine((data) => data.priceType !== "DIFERENCIAL" || !!data.futurePosition, {
    message: "La posición de futuro es obligatoria cuando el precio es diferencial",
    path: ["futurePosition"],
  })
  .refine((data) => data.priceType !== "FIJO" || data.price > 0, {
    message: "El precio debe ser mayor a 0",
    path: ["price"],
  })
  .refine((data) => !data.pssRequired || !!data.pssGrams, {
    message: "Los gramos de muestra son obligatorios cuando se requiere PSS",
    path: ["pssGrams"],
  });

export async function GET(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("clientId") ?? undefined;
  const quality = searchParams.get("quality") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;

  const contracts = await prisma.contract.findMany({
    where: {
      clientId: clientId || undefined,
      quality: quality ? { contains: quality } : undefined,
      status: (status as never) || undefined,
      contractDate: {
        gte: from ? new Date(from) : undefined,
        lte: to ? new Date(to) : undefined,
      },
    },
    include: { client: true, fixations: true },
    orderBy: { contractDate: "desc" },
  });

  return NextResponse.json(contracts);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createContractSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;

  let clientId = data.clientId;
  if (!clientId && data.newClientName) {
    const client = await prisma.client.create({
      data: { name: data.newClientName },
    });
    clientId = client.id;
  }

  if (!clientId) {
    return NextResponse.json({ error: "Debes indicar un cliente" }, { status: 400 });
  }

  const existing = await prisma.contract.findUnique({
    where: { contractNumber: data.contractNumber },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Ya existe un contrato con ese número" },
      { status: 409 }
    );
  }

  const contract = await prisma.contract.create({
    data: {
      contractNumber: data.contractNumber,
      clientId,
      contractDate: new Date(data.contractDate),
      sellerRef: data.sellerRef,
      buyerRef: data.buyerRef,
      broker: data.broker,
      brokerRef: data.brokerRef,
      quantity: data.quantity,
      kgPerUnit: data.kgPerUnit,
      packingType: data.packingType,
      additionalPacking: data.additionalPacking,
      quality: data.quality,
      cert: data.cert,
      certGroup: data.certGroup,
      shippingMonth: data.shippingMonth,
      shippingHalf: data.shippingHalf,
      port: data.port,
      priceType: data.priceType,
      price: data.price,
      futurePosition: data.priceType === "DIFERENCIAL" ? data.futurePosition : undefined,
      additionalLotsFx: data.priceType === "DIFERENCIAL" ? data.additionalLotsFx ?? 0 : 0,
      unidadesPorContenedor: data.unidadesPorContenedor,
      pssRequired: data.pssRequired ?? false,
      pssGrams: data.pssRequired ? data.pssGrams : undefined,
      pdfUrl: data.pdfUrl,
      notes: data.notes,
      status: "REGISTRADO",
      approvalStatus: "APROBADO",
      createdById: session.user.id,
    },
  });

  if (data.numeroLotesFisicos) {
    const lots = [];
    const perLot = data.quantity / data.numeroLotesFisicos;
    let assigned = 0;
    for (let i = 1; i <= data.numeroLotesFisicos; i++) {
      const isLast = i === data.numeroLotesFisicos;
      const unidades = isLast ? data.quantity - assigned : perLot;
      assigned += unidades;
      lots.push({ contractId: contract.id, lotNumber: i, type: "FISICO", unidades });
    }
    // Los lotes adicionales (solo financieros, sin café físico) solo aplican
    // cuando el precio es diferencial contra la posición de futuro.
    const additionalCount =
      data.priceType === "DIFERENCIAL" ? Math.round(data.additionalLotsFx ?? 0) : 0;
    for (let i = 1; i <= additionalCount; i++) {
      lots.push({
        contractId: contract.id,
        lotNumber: data.numeroLotesFisicos + i,
        type: "ADICIONAL",
      });
    }
    if (lots.length > 0) {
      await prisma.contractLot.createMany({ data: lots });
    }
  }

  const { totalKg } = calculateContractTotals(data);

  await notifyInternalTeam(
    `Nuevo contrato registrado: ${contract.contractNumber}`,
    `Se registró el contrato ${contract.contractNumber} (${totalKg.toLocaleString()} kg, precio ${data.priceType.toLowerCase()}).`
  );

  return NextResponse.json(contract, { status: 201 });
}
