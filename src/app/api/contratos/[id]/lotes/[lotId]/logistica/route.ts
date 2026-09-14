import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";
import { LOGISTICS_STAGES, nextLogisticsStage, previousLogisticsStage, type LogisticsStage } from "@/lib/contract-calculations";
import { notifyInternalTeam } from "@/lib/notifications";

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

const STAGE_LABELS: Record<LogisticsStage, string> = {
  TIENE_BOOKING: "Tiene booking",
  ASIGNADO: "Asignado",
  PROGRAMADO: "Programado",
  DESPACHADO: "Despachado",
  TIENE_DOCS: "Tiene docs",
};

/**
 * Avanza el lote a la siguiente etapa logística (booking → trilla →
 * transporte → despacho → docs), en orden estricto: solo se puede marcar la
 * etapa que sigue inmediatamente a la actual, y siempre con evidencia
 * (archivo o texto) adjunta.
 */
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
      shippingInstructions: { where: { active: true } },
    },
  });
  if (!lot || lot.contractId !== id) {
    return NextResponse.json({ error: "Lote no encontrado" }, { status: 404 });
  }
  if (isContractVoided(lot.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }
  if (lot.shippingInstructions.length === 0) {
    return NextResponse.json(
      { error: "Este lote todavía no tiene una Shipping Instruction registrada." },
      { status: 400 }
    );
  }

  const formData = await req.formData();
  const stage = formData.get("stage") as string | null;
  const file = formData.get("file") as File | null;
  const textContent = (formData.get("textContent") as string | null)?.trim() || null;

  if (!stage || !LOGISTICS_STAGES.includes(stage as LogisticsStage)) {
    return NextResponse.json({ error: "Etapa inválida" }, { status: 400 });
  }
  const expected = nextLogisticsStage(lot.logisticsStatus as LogisticsStage | null);
  if (stage !== expected) {
    return NextResponse.json(
      { error: "Las etapas se deben completar en orden, una a la vez." },
      { status: 400 }
    );
  }
  if (!file && !textContent) {
    return NextResponse.json(
      { error: "Adjunta un archivo o pega el texto de la evidencia." },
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
    const uploadsDir = path.join(process.cwd(), "public", "uploads", "logistica");
    await mkdir(uploadsDir, { recursive: true });
    const filename = `${randomUUID()}.${EXT_BY_TYPE[file.type]}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadsDir, filename), buffer);
    fileUrl = `/uploads/logistica/${filename}`;
    fileName = file.name;
  }

  await prisma.$transaction([
    prisma.logisticsEvidence.create({
      data: {
        lotId,
        stage: stage as LogisticsStage,
        fileUrl,
        fileName,
        textContent: textContent ?? undefined,
        registeredById: session.user.id,
      },
    }),
    prisma.contractLot.update({
      where: { id: lotId },
      data: { logisticsStatus: stage as LogisticsStage },
    }),
  ]);

  await notifyInternalTeam(
    `Lote #${lot.lotNumber} — ${STAGE_LABELS[stage as LogisticsStage]}`,
    `El lote #${lot.lotNumber} del contrato ${id} avanzó a la etapa "${STAGE_LABELS[stage as LogisticsStage]}".`
  );

  return NextResponse.json({ ok: true, logisticsStatus: stage });
}

/**
 * Revierte la etapa vigente: archiva su evidencia (no se borra) y retrocede
 * el marcador a la etapa anterior.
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
  const current = lot.logisticsStatus as LogisticsStage | null;
  if (!current) {
    return NextResponse.json({ error: "Este lote no tiene ninguna etapa que revertir." }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.logisticsEvidence.updateMany({
      where: { lotId, stage: current, active: true },
      data: { active: false },
    }),
    prisma.contractLot.update({
      where: { id: lotId },
      data: { logisticsStatus: previousLogisticsStage(current) },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
