import { NextResponse } from "next/server";
import { unlink } from "fs/promises";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { displayDocumentKind } from "@/lib/contract-calculations";
import { deriveSignatureStatus } from "@/lib/signature-status";
import { publicPathToAbs } from "@/lib/pdf-stamp";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; documentId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, documentId } = await params;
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

  await prisma.contractDocument.delete({ where: { id: documentId } });

  // El archivo físico se borra en el mejor esfuerzo — si ya no existe o
  // falla, no debe impedir que el registro quede eliminado.
  try {
    await unlink(publicPathToAbs(document.fileUrl));
  } catch {
    // no-op
  }

  // Los hechos del contrato (enviado / firmado cliente / firmado
  // Invercafe) y el pdfUrl "rápido" se recalculan a partir de los
  // documentos que quedan, para que no queden marcados como ciertos hechos
  // cuya única evidencia (el documento) acaba de borrarse.
  const remaining = await prisma.contractDocument.findMany({
    where: { contractId: id },
    orderBy: { createdAt: "asc" },
  });

  const clientSignedAt =
    remaining.find((d) => d.kind === "FIRMADO_CLIENTE")?.createdAt ?? null;
  const ourSignedAt = remaining.find((d) => d.kind === "FIRMADO_FINAL")?.createdAt ?? null;
  const sentDocs = remaining.filter((d) => d.sentToClientAt).sort((a, b) => {
    return (a.sentToClientAt as Date).getTime() - (b.sentToClientAt as Date).getTime();
  });
  const sentToClientAt = sentDocs[0]?.sentToClientAt ?? null;
  const latest = remaining[remaining.length - 1] ?? null;

  await prisma.contract.update({
    where: { id },
    data: {
      pdfUrl: latest?.fileUrl ?? null,
      sentToClientAt,
      clientSignedAt,
      ourSignedAt,
      signatureStatus: deriveSignatureStatus({ sentToClientAt, clientSignedAt, ourSignedAt }),
    },
  });

  const contract = await prisma.contract.findUnique({ where: { id } });
  if (contract) {
    await notifyInternalTeam(
      `Documento eliminado: ${contract.contractNumber}`,
      `Se eliminó un documento (${displayDocumentKind(document.kind)}, ${document.fileName}) del contrato ${contract.contractNumber}.`
    );
  }

  return NextResponse.json({ ok: true, latestDocumentId: latest?.id ?? null });
}
