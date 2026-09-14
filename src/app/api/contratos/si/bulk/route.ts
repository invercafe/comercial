import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isContractVoided } from "@/lib/contract-guard";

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

/**
 * Asigna la misma Shipping Instruction (archivo o texto) a varios lotes de
 * una sola vez — un mismo correo/documento de SI suele cubrir varios
 * contenedores. Mismo patrón tolerante que /api/pss/bulk: los lotes que no
 * califican se omiten con motivo en vez de bloquear a los demás.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const formData = await req.formData();
  let lotIds: string[];
  try {
    lotIds = JSON.parse((formData.get("lotIds") as string | null) ?? "[]");
  } catch {
    return NextResponse.json({ error: "lotIds inválido" }, { status: 400 });
  }
  if (!Array.isArray(lotIds) || lotIds.length === 0) {
    return NextResponse.json({ error: "Selecciona al menos un lote" }, { status: 400 });
  }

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

  const lots = await prisma.contractLot.findMany({
    where: { id: { in: lotIds } },
    include: {
      contract: true,
      pssShipments: { orderBy: { createdAt: "asc" } },
      shippingInstructions: { where: { active: true } },
    },
  });

  const applied: string[] = [];
  const skipped: { lotId: string; reason: string }[] = [];

  for (const lot of lots) {
    if (isContractVoided(lot.contract.status)) {
      skipped.push({ lotId: lot.id, reason: "El contrato está anulado" });
      continue;
    }
    if (lot.shippingInstructions.length > 0) {
      skipped.push({ lotId: lot.id, reason: "Ya tiene una SI activa" });
      continue;
    }
    const activeShipments = lot.pssShipments.filter((s) => s.active);
    const latest = activeShipments[activeShipments.length - 1];
    if (lot.contract.pssRequired && latest?.approvalStatus !== "APROBADO") {
      skipped.push({ lotId: lot.id, reason: "Primero debe aprobarse la muestra (PSS) de este lote" });
      continue;
    }

    await prisma.shippingInstruction.create({
      data: {
        lotId: lot.id,
        fileUrl,
        fileName,
        textContent: textContent ?? undefined,
        receivedById: session.user.id,
      },
    });
    applied.push(lot.id);
  }

  return NextResponse.json({ applied: applied.length, skipped });
}
