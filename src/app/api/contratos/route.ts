import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { calculateContractTotals, hasAtMostTwoDecimals } from "@/lib/contract-calculations";
import { generateContractNumber } from "@/lib/contracts";
import { buildDocumentFileName } from "@/lib/document-naming";

const createContractSchema = z
  .object({
    client: z.string().min(1),
    clientFinal: z.string().optional(),
    clientEmail: z.string().email().optional().or(z.literal("")),
    contractDate: z.string().min(1),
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
    containerSize: z.string().optional(),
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
  .refine((data) => data.priceType !== "FIJO" || hasAtMostTwoDecimals(data.price), {
    message: "El precio debe tener el formato 000.00 (máximo 2 decimales)",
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
  const client = searchParams.get("client") ?? undefined;
  const quality = searchParams.get("quality") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;

  const contracts = await prisma.contract.findMany({
    where: {
      client: client || undefined,
      quality: quality ? { contains: quality } : undefined,
      status: (status as never) || undefined,
      contractDate: {
        gte: from ? new Date(from) : undefined,
        lte: to ? new Date(to) : undefined,
      },
    },
    include: { fixations: true },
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
  const contractNumber = await generateContractNumber();

  const contract = await prisma.contract.create({
    data: {
      contractNumber,
      client: data.client,
      clientFinal: data.clientFinal,
      clientEmail: data.clientEmail || undefined,
      contractDate: new Date(data.contractDate),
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
      containerSize: data.containerSize,
      pssRequired: data.pssRequired ?? false,
      pssGrams: data.pssRequired ? data.pssGrams : undefined,
      pdfUrl: data.pdfUrl,
      notes: data.notes,
      status: "REGISTRADO",
      approvalStatus: "APROBADO",
      createdById: session.user.id,
    },
  });

  if (data.buyerRef) {
    await prisma.buyerRefHistory.create({
      data: { contractId: contract.id, reference: data.buyerRef, changedById: session.user.id },
    });
  }

  if (data.pdfUrl) {
    await prisma.contractDocument.create({
      data: {
        contractId: contract.id,
        fileUrl: data.pdfUrl,
        fileName: buildDocumentFileName({
          contractNumber: contract.contractNumber,
          buyerRef: contract.buyerRef,
          kind: "BORRADOR",
        }),
        kind: "BORRADOR",
        uploadedById: session.user.id,
      },
    });
  }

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
