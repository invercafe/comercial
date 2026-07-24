import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { reconcileContractLots } from "@/lib/contracts";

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
      client: true,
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

  const body = await req.json();
  const parsed = updateContractSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const hasLots = existing.lots.length > 0;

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

  if (data.contractNumber !== existing.contractNumber) {
    const conflict = await prisma.contract.findUnique({
      where: { contractNumber: data.contractNumber },
    });
    if (conflict) {
      return NextResponse.json(
        { error: "Ya existe un contrato con ese número" },
        { status: 409 }
      );
    }
  }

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
      contractNumber: data.contractNumber,
      clientId,
      contractDate: new Date(data.contractDate),
      sellerRef: data.sellerRef,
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
    },
  });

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
    // El contrato ya tenía lotes: si la cantidad, el tamaño de contenedor o
    // los lotes adicionales cambiaron, se completan los renglones que
    // falten (nunca se borran ni renumeran los ya existentes).
    await reconcileContractLots(contract.id);
  }

  await notifyInternalTeam(
    `Contrato editado: ${contract.contractNumber}`,
    `Se editó el contrato ${contract.contractNumber}.`
  );

  return NextResponse.json(contract);
}
