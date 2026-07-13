import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";

const createContractSchema = z.object({
  contractNumber: z.string().min(1),
  clientId: z.string().min(1).optional(),
  newClientName: z.string().min(1).optional(),
  product: z.string().min(1),
  quantity: z.coerce.number().positive(),
  unit: z.string().min(1),
  price: z.coerce.number().positive(),
  currency: z.string().min(1),
  contractDate: z.string().min(1),
  pdfUrl: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("clientId") ?? undefined;
  const product = searchParams.get("product") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;

  const contracts = await prisma.contract.findMany({
    where: {
      clientId: clientId || undefined,
      product: product ? { contains: product } : undefined,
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
      product: data.product,
      quantity: data.quantity,
      unit: data.unit,
      price: data.price,
      currency: data.currency,
      contractDate: new Date(data.contractDate),
      pdfUrl: data.pdfUrl,
      notes: data.notes,
      status: "REGISTRADO",
      approvalStatus: "PENDIENTE",
      createdById: session.user.id,
    },
  });

  await notifyInternalTeam(
    `Nuevo contrato pendiente de aprobación: ${contract.contractNumber}`,
    `Se registró el contrato ${contract.contractNumber} (${data.product}, ${data.quantity} ${data.unit}) y está pendiente de aprobación.`
  );

  return NextResponse.json(contract, { status: 201 });
}
