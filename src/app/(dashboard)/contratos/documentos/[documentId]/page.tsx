import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isMailerConfigured } from "@/lib/mailer";
import { displaySignatureStatus, displayDocumentKind } from "@/lib/contract-calculations";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DocumentSendForm } from "@/components/forms/document-send-form";
import { DocumentUploadForm } from "@/components/forms/document-upload-form";
import { SignDocumentPanel } from "@/components/forms/sign-document-panel";
import { DocumentDeleteButton } from "@/components/forms/document-delete-button";

export default async function DocumentoViewerPage({
  params,
}: {
  params: Promise<{ documentId: string }>;
}) {
  const { documentId } = await params;
  const session = await auth();

  const document = await prisma.contractDocument.findUnique({
    where: { id: documentId },
    include: {
      contract: {
        include: { documents: { orderBy: { createdAt: "desc" }, include: { uploadedBy: true } } },
      },
      uploadedBy: true,
      sentBy: true,
    },
  });

  if (!document) notFound();

  const currentUser = session
    ? await prisma.user.findUnique({ where: { id: session.user.id } })
    : null;

  const { contract } = document;
  const statusInfo = displaySignatureStatus(contract.signatureStatus);
  const isVoided = contract.status === "CANCELADO";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-neutral-500">
            <Link href="/contratos/documentos" className="hover:underline">
              Documentos
            </Link>
            {" / "}
            <Link href={`/contratos/${contract.id}`} className="hover:underline">
              {contract.contractNumber}
            </Link>
          </p>
          <h1 className="text-lg font-semibold text-neutral-900">{document.fileName}</h1>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
          <div className="flex gap-1.5 text-[11px] text-neutral-400">
            <span className={contract.sentToClientAt ? "text-green-700" : ""}>
              {contract.sentToClientAt ? "✓" : "·"} Enviado
            </span>
            <span className={contract.clientSignedAt ? "text-green-700" : ""}>
              {contract.clientSignedAt ? "✓" : "·"} Firma cliente
            </span>
            <span className={contract.ourSignedAt ? "text-green-700" : ""}>
              {contract.ourSignedAt ? "✓" : "·"} Firma Invercafe
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <Card className="h-[80vh] overflow-hidden">
            <iframe src={document.fileUrl} className="h-full w-full" title={document.fileName} />
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Detalles</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-1.5 text-sm text-neutral-700">
              <div>
                <span className="text-neutral-400">Tipo: </span>
                {displayDocumentKind(document.kind)}
              </div>
              <div>
                <span className="text-neutral-400">Cliente: </span>
                {contract.client}
              </div>
              {contract.buyerRef && (
                <div>
                  <span className="text-neutral-400">Ref. cliente: </span>
                  {contract.buyerRef}
                </div>
              )}
              <div>
                <span className="text-neutral-400">Subido por: </span>
                {document.uploadedBy.name} · {document.createdAt.toISOString().slice(0, 10)}
              </div>
              {document.notes && (
                <div>
                  <span className="text-neutral-400">Notas: </span>
                  {document.notes}
                </div>
              )}
              {document.sentToClientAt && (
                <div className="text-xs text-neutral-400">
                  Enviado a {document.sentToEmail} el {document.sentToClientAt.toISOString().slice(0, 10)}
                  {document.sentBy ? ` por ${document.sentBy.name}` : ""}
                </div>
              )}
              {!isVoided && (
                <div className="flex justify-end pt-1">
                  <DocumentDeleteButton
                    contractId={contract.id}
                    documentId={document.id}
                    navigateAfterDelete
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {isVoided && (
            <Card>
              <CardContent className="pt-6 text-sm text-neutral-500">
                Este contrato está anulado — no se pueden gestionar sus documentos (enviar,
                firmar, subir ni eliminar).
              </CardContent>
            </Card>
          )}

          {!isVoided && (
            <Card>
              <CardHeader>
                <CardTitle>Enviar al cliente</CardTitle>
              </CardHeader>
              <CardContent>
                <DocumentSendForm
                  contractId={contract.id}
                  documentId={document.id}
                  suggestedEmail={contract.clientEmail ?? ""}
                  mailerConfigured={isMailerConfigured()}
                />
              </CardContent>
            </Card>
          )}

          {!isVoided && (
            <Card>
              <CardHeader>
                <CardTitle>Contrafirmar</CardTitle>
              </CardHeader>
              <CardContent>
                <SignDocumentPanel
                  contractId={contract.id}
                  documentId={document.id}
                  documentFileUrl={document.fileUrl}
                  signatureImageUrl={currentUser?.signatureImageUrl ?? null}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Historial de este contrato</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <ul className="flex flex-col gap-1.5 text-xs">
                {contract.documents.map((doc) => (
                  <li key={doc.id}>
                    <Link
                      href={`/contratos/documentos/${doc.id}`}
                      className={
                        doc.id === document.id
                          ? "font-medium text-neutral-900"
                          : "text-blue-600 hover:underline"
                      }
                    >
                      {displayDocumentKind(doc.kind)} · {doc.createdAt.toISOString().slice(0, 10)}
                    </Link>
                  </li>
                ))}
              </ul>
              {!isVoided && <DocumentUploadForm contractId={contract.id} />}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
