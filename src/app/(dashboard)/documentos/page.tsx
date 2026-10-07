import { prisma } from "@/lib/prisma";
import { isMailerConfigured } from "@/lib/mailer";
import { DocumentsFolderBrowser } from "@/components/forms/documents-folder-browser";

export default async function DocumentosPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;
  const contracts = await prisma.contract.findMany({
    include: {
      documents: {
        orderBy: { createdAt: "desc" },
        include: { uploadedBy: true, sentBy: true },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  return (
    <DocumentsFolderBrowser
      mailerConfigured={isMailerConfigured()}
      initialContractId={params.contract ?? null}
      contracts={contracts.map((contract) => ({
        id: contract.id,
        contractNumber: contract.contractNumber,
        client: contract.client,
        clientEmail: contract.clientEmail,
        buyerRef: contract.buyerRef,
        contractStatus: contract.status,
        signatureStatus: contract.signatureStatus,
        sentToClientAt: contract.sentToClientAt ? contract.sentToClientAt.toISOString() : null,
        clientSignedAt: contract.clientSignedAt ? contract.clientSignedAt.toISOString() : null,
        ourSignedAt: contract.ourSignedAt ? contract.ourSignedAt.toISOString() : null,
        documents: contract.documents.map((doc) => ({
          id: doc.id,
          fileUrl: doc.fileUrl,
          fileName: doc.fileName,
          kind: doc.kind,
          notes: doc.notes,
          uploadedByName: doc.uploadedBy.name,
          createdAt: doc.createdAt.toISOString(),
          sentToClientAt: doc.sentToClientAt ? doc.sentToClientAt.toISOString() : null,
          sentToEmail: doc.sentToEmail,
          sentByName: doc.sentBy?.name ?? null,
        })),
      }))}
    />
  );
}
