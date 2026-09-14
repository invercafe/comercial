import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";
import { isMailerConfigured, sendClientEmail } from "@/lib/mailer";
import { displayDocumentKind } from "@/lib/contract-calculations";
import { deriveSignatureStatus } from "@/lib/signature-status";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const sendDocumentSchema = z.object({
  to: z.string().email(),
  subject: z.string().optional(),
  message: z.string().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; documentId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (!isMailerConfigured()) {
    return NextResponse.json(
      {
        error:
          "El envío de correo no está configurado todavía. Agrega SMTP_HOST, SMTP_USER y SMTP_PASS a .env para activarlo.",
      },
      { status: 400 }
    );
  }

  const { id, documentId } = await params;
  const body = await req.json();
  const parsed = sendDocumentSchema.safeParse(body);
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
  const subject =
    data.subject || `${document.contract.contractNumber} — ${displayDocumentKind(document.kind)}`;
  const text =
    data.message ||
    `Adjuntamos el documento del contrato ${document.contract.contractNumber} (${displayDocumentKind(document.kind)}).`;

  try {
    await sendClientEmail({ to: data.to, subject, text, attachmentPath: document.fileUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No se pudo enviar el correo" },
      { status: 400 }
    );
  }

  await prisma.contractDocument.update({
    where: { id: documentId },
    data: { sentToClientAt: new Date(), sentToEmail: data.to, sentById: session.user.id },
  });

  const sentToClientAt = document.contract.sentToClientAt ?? new Date();
  await prisma.contract.update({
    where: { id },
    data: {
      sentToClientAt,
      signatureStatus: deriveSignatureStatus({
        sentToClientAt,
        clientSignedAt: document.contract.clientSignedAt,
        ourSignedAt: document.contract.ourSignedAt,
      }),
    },
  });

  await notifyInternalTeam(
    `Documento enviado por correo: ${document.contract.contractNumber}`,
    `Se envió el documento (${displayDocumentKind(document.kind)}) del contrato ${document.contract.contractNumber} a ${data.to}.`
  );

  return NextResponse.json({ ok: true });
}
