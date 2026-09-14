import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { reconcileContractLots } from "@/lib/contracts";
import { hasAtMostTwoDecimals } from "@/lib/contract-calculations";
import { buildDocumentFileName } from "@/lib/document-naming";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const contract = await prisma.contract.findUnique({
    where: { id },
    include: {
      fixations: { orderBy: { fixedDate: "asc" } },
    },
  });

  if (!contract) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  return NextResponse.json(contract);
}

const updateContractSchema = z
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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await prisma.contract.findUnique({
    where: { id },
    include: { lots: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }
  if (isContractVoided(existing.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  const body = await req.json();
  const parsed = updateContractSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const hasLots = existing.lots.length > 0;

  if (hasLots) {
    const assignedFisico = existing.lots
      .filter((l) => l.type === "FISICO")
      .reduce((sum, l) => sum + (l.unidades ?? 0), 0);
    if (data.quantity < assignedFisico - 1e-6) {
      return NextResponse.json(
        {
          error: `La cantidad (${data.quantity}) no puede ser menor a lo ya asignado a los lotes físicos (${assignedFisico}). Ajusta primero la distribución de lotes.`,
        },
        { status: 400 }
      );
    }
  }

  const contract = await prisma.contract.update({
    where: { id },
    data: {
      client: data.client,
      clientFinal: data.clientFinal,
      clientEmail: data.clientEmail || null,
      contractDate: new Date(data.contractDate),
      buyerRef: data.buyerRef,
      broker: data.broker,
      brokerRef: data.brokerRef,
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
      futurePosition: data.priceType === "DIFERENCIAL" ? data.futurePosition : null,
      additionalLotsFx: data.priceType === "DIFERENCIAL" ? data.additionalLotsFx ?? 0 : 0,
      pssRequired: data.pssRequired ?? false,
      pssGrams: data.pssRequired ? data.pssGrams : null,
      pdfUrl: data.pdfUrl,
      notes: data.notes,
      quantity: data.quantity,
      kgPerUnit: data.kgPerUnit,
      unidadesPorContenedor: data.unidadesPorContenedor,
      containerSize: data.containerSize,
    },
  });

  // Si se subió un PDF nuevo, además de actualizar el puntero rápido
  // (Contract.pdfUrl) queda como una versión nueva en el repositorio de
  // documentos — nunca se pierde el rastro de versiones anteriores.
  if (data.pdfUrl && data.pdfUrl !== existing.pdfUrl) {
    await prisma.contractDocument.create({
      data: {
        contractId: id,
        fileUrl: data.pdfUrl,
        fileName: buildDocumentFileName({
          contractNumber: existing.contractNumber,
          buyerRef: data.buyerRef ?? existing.buyerRef,
          kind: "BORRADOR",
        }),
        kind: "BORRADOR",
        uploadedById: session.user.id,
      },
    });
  }

  // referencia_cliente (buyerRef) queda versionada: si cambió, se cierra la
  // versión vigente y se abre una nueva con quién y cuándo la cambió — el
  // valor histórico nunca se sobrescribe en silencio.
  const newBuyerRef = data.buyerRef ?? "";
  if (newBuyerRef !== (existing.buyerRef ?? "")) {
    await prisma.buyerRefHistory.updateMany({
      where: { contractId: id, validTo: null },
      data: { validTo: new Date() },
    });
    if (newBuyerRef) {
      await prisma.buyerRefHistory.create({
        data: { contractId: id, reference: newBuyerRef, changedById: session.user.id },
      });
    }
  }

  if (!hasLots && data.numeroLotesFisicos) {
    const lots = [];
    const perLot = data.quantity / data.numeroLotesFisicos;
    let assigned = 0;
    for (let i = 1; i <= data.numeroLotesFisicos; i++) {
      const isLast = i === data.numeroLotesFisicos;
      const unidades = isLast ? data.quantity - assigned : perLot;
      assigned += unidades;
      lots.push({ contractId: contract.id, lotNumber: i, type: "FISICO", unidades });
    }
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
  } else if (hasLots) {
    // El contrato ya tenía lotes: si cambió el kg por unidad o las unidades
    // por contenedor, se reparticiona la cantidad completa según el nuevo
    // tamaño (solo si ningún lote físico tiene aún fijación, ICO o PSS). En
    // cualquier otro caso solo se completan los renglones que falten, sin
    // borrar ni renumerar los ya existentes.
    const containerConfigChanged =
      Math.abs(existing.kgPerUnit - data.kgPerUnit) > 1e-9 ||
      Math.abs((existing.unidadesPorContenedor ?? 0) - (data.unidadesPorContenedor ?? 0)) > 1e-9;
    await reconcileContractLots(contract.id, { repartition: containerConfigChanged });
  }

  await notifyInternalTeam(
    `Contrato editado: ${contract.contractNumber}`,
    `Se editó el contrato ${contract.contractNumber}.`
  );

  return NextResponse.json(contract);
}
