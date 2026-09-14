import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const ALLOWED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
];
const EXT_BY_TYPE: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/png": "png",
  "image/jpeg": "jpg",
};

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; lotId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, lotId } = await params;
  const lot = await prisma.contractLot.findUnique({
    where: { id: lotId },
    include: {
      contract: true,
      pssShipments: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!lot || lot.contractId !== id) {
    return NextResponse.json({ error: "Lote no encontrado" }, { status: 404 });
  }
  if (isContractVoided(lot.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  // Las SI (Shipping Instructions) solo tienen sentido después de que la
  // muestra de este lote quedó aprobada — antes de eso no hay nada que
  // programar todavía para la exportación. Si el contrato no requiere PSS,
  // no hay nada que esperar: el lote queda habilitado directamente.
  const activeShipments = lot.pssShipments.filter((s) => s.active);
  const latest = activeShipments[activeShipments.length - 1];
  if (lot.contract.pssRequired && latest?.approvalStatus !== "APROBADO") {
    return NextResponse.json(
      { error: "Primero debe aprobarse la muestra (PSS) de este lote." },
      { status: 400 }
    );
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const textContent = (formData.get("textContent") as string | null)?.trim() || null;

  if (!file && !textContent) {
    return NextResponse.json(
      { error: "Adjunta un archivo o pega el texto de la SI." },
      { status: 400 }
    );
  }

  let fileUrl: string | undefined;
  let fileName: string | undefined;
  if (file) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Formato no soportado. Usa PDF, Word (doc/docx), PNG o JPG." },
        { status: 400 }
      );
    }
    const uploadsDir = path.join(process.cwd(), "public", "uploads", "si");
    await mkdir(uploadsDir, { recursive: true });
    const filename = `${randomUUID()}.${EXT_BY_TYPE[file.type]}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadsDir, filename), buffer);
    fileUrl = `/uploads/si/${filename}`;
    fileName = file.name;
  }

  const instruction = await prisma.shippingInstruction.create({
    data: {
      lotId,
      fileUrl,
      fileName,
      textContent: textContent ?? undefined,
      receivedById: session.user.id,
    },
  });

  return NextResponse.json(instruction, { status: 201 });
}

/**
 * Anula la SI vigente del lote — no se borra, queda archivada en el
 * historial, igual que PSS.
 */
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

  await prisma.shippingInstruction.updateMany({
    where: { lotId, active: true },
    data: { active: false },
  });

  return NextResponse.json({ ok: true });
}
