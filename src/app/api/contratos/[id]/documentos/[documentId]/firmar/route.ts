import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { buildDocumentFileName } from "@/lib/document-naming";
import { deriveSignatureStatus } from "@/lib/signature-status";
import { stampSignatureOnPdf, publicPathToAbs, type SignaturePlacement } from "@/lib/pdf-stamp";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const manualPointSchema = z.object({
  pageNumber: z.coerce.number().int().positive(),
  x: z.coerce.number(),
  y: z.coerce.number(),
});

const firmarSchema = z
  .object({
    mode: z.enum(["auto", "manual", "preset"]).default("auto"),
    anchorText: z.string().optional(),
    position: z.enum(["bottom-right", "bottom-left", "bottom-center", "top-right"]).optional(),
    pageNumber: z.coerce.number().int().positive().optional(),
    // Uno o dos puntos señalados a mano — un documento a veces necesita la
    // firma en dos lugares distintos.
    points: z.array(manualPointSchema).min(1).max(2).optional(),
    width: z.coerce.number().positive().optional(),
    notes: z.string().optional(),
  })
  .refine((d) => d.mode !== "auto" || !!d.anchorText, {
    message: "Falta el texto ancla",
    path: ["anchorText"],
  })
  .refine((d) => d.mode !== "manual" || (d.points && d.points.length > 0), {
    message: "Falta al menos un punto señalado en la página",
    path: ["points"],
  });

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; documentId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user?.signatureImageUrl) {
    return NextResponse.json(
      { error: "Primero sube tu firma (imagen) para poder contrafirmar documentos." },
      { status: 400 }
    );
  }

  const { id, documentId } = await params;
  const body = await req.json();
  const parsed = firmarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const document = await prisma.contractDocument.findUnique({
    where: { id: documentId },
    include: { contract: true },
  });
  if (!document || document.contractId !== id) {
    return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
  }
  if (isContractVoided(document.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  const data = parsed.data;
  const placement: SignaturePlacement =
    data.mode === "manual"
      ? { type: "manual", points: data.points! }
      : data.mode === "auto"
        ? {
            type: "anchor",
            anchorText: data.anchorText!,
            pageNumber: data.pageNumber,
            fallback: data.position ?? "bottom-right",
          }
        : { type: "preset", position: data.position ?? "bottom-right", pageNumber: data.pageNumber };

  let result: Awaited<ReturnType<typeof stampSignatureOnPdf>>;
  try {
    result = await stampSignatureOnPdf({
      sourcePdfAbsPath: publicPathToAbs(document.fileUrl),
      signatureImageAbsPath: publicPathToAbs(user.signatureImageUrl),
      placement,
      width: data.width,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No se pudo firmar el documento" },
      { status: 400 }
    );
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads", "contratos");
  await mkdir(uploadsDir, { recursive: true });
  const filename = `${randomUUID()}.pdf`;
  await writeFile(path.join(uploadsDir, filename), result.bytes);
  const fileUrl = `/uploads/contratos/${filename}`;

  const fileName = buildDocumentFileName({
    contractNumber: document.contract.contractNumber,
    buyerRef: document.contract.buyerRef,
    kind: "FIRMADO_FINAL",
  });

  const placementNote =
    result.placementUsed === "anchor"
      ? `ubicada junto al texto "${data.anchorText}"`
      : result.placementUsed === "manual"
        ? data.points!.length > 1
          ? `ubicada en los ${data.points!.length} puntos señalados manualmente`
          : "ubicada donde se señaló manualmente"
        : data.mode === "auto"
          ? `no se encontró el texto "${data.anchorText}"; se usó una posición por defecto`
          : "ubicada en una posición fija";

  const newDocument = await prisma.contractDocument.create({
    data: {
      contractId: id,
      fileUrl,
      fileName,
      kind: "FIRMADO_FINAL",
      notes: data.notes || `Contrafirmado por ${user.name} (${placementNote})`,
      uploadedById: session.user.id,
    },
  });

  const ourSignedAt = document.contract.ourSignedAt ?? new Date();
  await prisma.contract.update({
    where: { id },
    data: {
      pdfUrl: fileUrl,
      ourSignedAt,
      signatureStatus: deriveSignatureStatus({
        sentToClientAt: document.contract.sentToClientAt,
        clientSignedAt: document.contract.clientSignedAt,
        ourSignedAt,
      }),
    },
  });

  await notifyInternalTeam(
    `Contrato contrafirmado: ${document.contract.contractNumber}`,
    `${user.name} contrafirmó el documento del contrato ${document.contract.contractNumber} (${placementNote}). Revisar en /documentos`
  );

  return NextResponse.json(
    { ok: true, documentId: newDocument.id, anchorFound: result.anchorFound ?? null },
    { status: 201 }
  );
}
