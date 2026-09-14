import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { buildDocumentFileName } from "@/lib/document-naming";
import { deriveSignatureStatus } from "@/lib/signature-status";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const createDocumentSchema = z.object({
  fileUrl: z.string().min(1),
  kind: z.enum(["BORRADOR", "FIRMADO_CLIENTE", "FIRMADO_FINAL", "OTRO"]),
  notes: z.string().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = createDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const contract = await prisma.contract.findUnique({ where: { id } });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }
  if (isContractVoided(contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }

  const data = parsed.data;
  const fileName = buildDocumentFileName({
    contractNumber: contract.contractNumber,
    buyerRef: contract.buyerRef,
    kind: data.kind,
  });
  await prisma.contractDocument.create({
    data: {
      contractId: id,
      fileUrl: data.fileUrl,
      fileName,
      kind: data.kind,
      notes: data.notes,
      uploadedById: session.user.id,
    },
  });

  // Subir un documento firmado manualmente (ej. lo firmó el cliente por
  // fuera de la herramienta y solo se sube el resultado) también deja
  // constancia del hecho, igual que las acciones "Enviar"/"Firmar".
  const clientSignedAt =
    data.kind === "FIRMADO_CLIENTE" ? contract.clientSignedAt ?? new Date() : contract.clientSignedAt;
  const ourSignedAt =
    data.kind === "FIRMADO_FINAL" ? contract.ourSignedAt ?? new Date() : contract.ourSignedAt;

  await prisma.contract.update({
    where: { id },
    data: {
      pdfUrl: data.fileUrl,
      clientSignedAt,
      ourSignedAt,
      signatureStatus: deriveSignatureStatus({
        sentToClientAt: contract.sentToClientAt,
        clientSignedAt,
        ourSignedAt,
      }),
    },
  });

  await notifyInternalTeam(
    `Documento subido: ${contract.contractNumber}`,
    `Se subió un documento (${data.kind}) al contrato ${contract.contractNumber}. Revisar en /contratos/documentos`
  );

  return NextResponse.json({ ok: true }, { status: 201 });
}
