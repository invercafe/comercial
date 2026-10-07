"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Folder as FolderIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { displaySignatureStatus, displayDocumentKind } from "@/lib/contract-calculations";
import { DocumentUploadForm } from "@/components/forms/document-upload-form";
import { DocumentSendForm } from "@/components/forms/document-send-form";
import { DocumentDeleteButton } from "@/components/forms/document-delete-button";

type Document = {
  id: string;
  fileUrl: string;
  fileName: string;
  kind: string;
  notes: string | null;
  uploadedByName: string;
  createdAt: string;
  sentToClientAt: string | null;
  sentToEmail: string | null;
  sentByName: string | null;
};

type ContractRow = {
  id: string;
  contractNumber: string;
  client: string;
  clientEmail: string | null;
  buyerRef: string | null;
  contractStatus: string;
  signatureStatus: string;
  sentToClientAt: string | null;
  clientSignedAt: string | null;
  ourSignedAt: string | null;
  documents: Document[];
};

const KINDS = ["BORRADOR", "FIRMADO_CLIENTE", "FIRMADO_FINAL", "OTRO"] as const;

function FolderCard({
  label,
  sublabel,
  count,
  badge,
  onClick,
}: {
  label: string;
  sublabel?: string;
  count: number;
  badge?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-start gap-2 rounded-lg border border-neutral-200 bg-white p-4 text-left hover:border-neutral-300 hover:bg-neutral-50"
    >
      <FolderIcon className="h-8 w-8 text-amber-500" strokeWidth={1.5} />
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-neutral-900">{label}</span>
        {sublabel && <span className="text-xs text-neutral-400">{sublabel}</span>}
        {badge}
      </div>
      <span className="text-xs text-neutral-400">
        {count} documento{count === 1 ? "" : "s"}
      </span>
    </button>
  );
}

function DocumentRow({
  doc,
  contractId,
  clientEmail,
  mailerConfigured,
  isVoided,
  contextLabel,
}: {
  doc: Document;
  contractId: string;
  clientEmail: string | null;
  mailerConfigured: boolean;
  isVoided: boolean;
  /** Solo se muestra en la vista "por tipo", donde una carpeta junta documentos de varios contratos. */
  contextLabel?: string;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-neutral-200 bg-white p-2 text-xs">
      <div className="flex flex-col gap-0.5">
        <span className="font-medium text-neutral-800">
          {displayDocumentKind(doc.kind)}
          {doc.sentToClientAt && (
            <span className="ml-2 rounded-full bg-green-100 px-1.5 py-0.5 text-[10px] font-normal text-green-700">
              Enviado
            </span>
          )}
        </span>
        {contextLabel && <span className="text-neutral-500">{contextLabel}</span>}
        <Link href={`/documentos/${doc.id}`} className="text-blue-600 hover:underline">
          {doc.fileName}
        </Link>
        <span className="text-neutral-400">
          subido por {doc.uploadedByName} · {doc.createdAt.slice(0, 10)}
        </span>
        {doc.sentToClientAt && (
          <span className="text-neutral-400">
            enviado a {doc.sentToEmail} el {doc.sentToClientAt.slice(0, 10)} por {doc.sentByName}
          </span>
        )}
        {doc.notes && <span className="text-neutral-400">{doc.notes}</span>}
      </div>
      {!isVoided && (
        <div className="flex items-start gap-2">
          <DocumentSendForm
            contractId={contractId}
            documentId={doc.id}
            suggestedEmail={clientEmail ?? ""}
            mailerConfigured={mailerConfigured}
          />
          <DocumentDeleteButton contractId={contractId} documentId={doc.id} />
        </div>
      )}
    </li>
  );
}

export function DocumentsFolderBrowser({
  contracts,
  mailerConfigured,
  initialContractId,
}: {
  contracts: ContractRow[];
  mailerConfigured: boolean;
  initialContractId?: string | null;
}) {
  const [view, setView] = useState<"contrato" | "tipo">("contrato");
  const [openFolder, setOpenFolder] = useState<string | null>(initialContractId ?? null);
  const [search, setSearch] = useState("");

  const contractsById = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts]);

  const allDocuments = useMemo(
    () =>
      contracts.flatMap((c) =>
        c.documents.map((d) => ({
          doc: d,
          contractId: c.id,
          contractNumber: c.contractNumber,
          client: c.client,
          clientEmail: c.clientEmail,
          isVoided: c.contractStatus === "CANCELADO",
        }))
      ),
    [contracts]
  );

  const searchLower = search.trim().toLowerCase();
  const filteredContracts = contracts.filter((c) => {
    if (!searchLower) return true;
    return (
      c.contractNumber.toLowerCase().includes(searchLower) ||
      c.client.toLowerCase().includes(searchLower) ||
      (c.buyerRef ?? "").toLowerCase().includes(searchLower)
    );
  });

  function switchView(next: "contrato" | "tipo") {
    setView(next);
    setOpenFolder(null);
    setSearch("");
  }

  const openContract = view === "contrato" && openFolder ? contractsById.get(openFolder) : null;
  const openKind = view === "tipo" ? openFolder : null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Documentos</h1>
        <p className="text-sm text-neutral-500">
          Repositorio de contratos y su estado de firma.
        </p>
      </div>

      {!mailerConfigured && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
          El envío de correo no está configurado (faltan SMTP_HOST/SMTP_USER/SMTP_PASS en
          .env). Puedes subir y organizar documentos, pero el botón &quot;Enviar al
          cliente&quot; queda deshabilitado hasta configurarlo.
        </p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => switchView("contrato")}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            view === "contrato" ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-600"
          }`}
        >
          Por contrato
        </button>
        <button
          type="button"
          onClick={() => switchView("tipo")}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            view === "tipo" ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-600"
          }`}
        >
          Por tipo
        </button>
      </div>

      {!openFolder && (
        <>
          {view === "contrato" && (
            <Input
              placeholder="Buscar por contrato, cliente o referencia"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-xs"
            />
          )}

          {view === "contrato" ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filteredContracts.map((c) => {
                const statusInfo = displaySignatureStatus(c.signatureStatus);
                return (
                  <FolderCard
                    key={c.id}
                    label={c.contractNumber}
                    sublabel={c.client}
                    count={c.documents.length}
                    badge={<Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>}
                    onClick={() => setOpenFolder(c.id)}
                  />
                );
              })}
              {filteredContracts.length === 0 && (
                <p className="col-span-full text-sm text-neutral-400">
                  No hay contratos que coincidan.
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {KINDS.map((k) => (
                <FolderCard
                  key={k}
                  label={displayDocumentKind(k)}
                  count={allDocuments.filter((d) => d.doc.kind === k).length}
                  onClick={() => setOpenFolder(k)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {openContract && (
        <Card>
          <CardContent className="flex flex-col gap-3 pt-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                className="text-xs text-blue-600 hover:underline"
                onClick={() => setOpenFolder(null)}
              >
                ← Volver a carpetas
              </button>
              <Link
                href={`/contratos/${openContract.id}`}
                className="text-xs text-blue-600 hover:underline"
              >
                Ver contrato →
              </Link>
            </div>
            <h2 className="text-sm font-semibold text-neutral-900">
              {openContract.contractNumber} — {openContract.client}
              {openContract.contractStatus === "CANCELADO" && (
                <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-normal text-neutral-500">
                  Anulado
                </span>
              )}
            </h2>
            {openContract.documents.length === 0 ? (
              <p className="text-xs text-neutral-500">Todavía no hay documentos para este contrato.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {openContract.documents.map((doc) => (
                  <DocumentRow
                    key={doc.id}
                    doc={doc}
                    contractId={openContract.id}
                    clientEmail={openContract.clientEmail}
                    mailerConfigured={mailerConfigured}
                    isVoided={openContract.contractStatus === "CANCELADO"}
                  />
                ))}
              </ul>
            )}
            {openContract.contractStatus === "CANCELADO" ? (
              <p className="text-xs text-neutral-400">
                Este contrato está anulado — no se pueden gestionar sus documentos.
              </p>
            ) : (
              <DocumentUploadForm contractId={openContract.id} />
            )}
          </CardContent>
        </Card>
      )}

      {openKind && (
        <Card>
          <CardContent className="flex flex-col gap-3 pt-4">
            <button
              type="button"
              className="self-start text-xs text-blue-600 hover:underline"
              onClick={() => setOpenFolder(null)}
            >
              ← Volver a carpetas
            </button>
            <h2 className="text-sm font-semibold text-neutral-900">{displayDocumentKind(openKind)}</h2>
            {(() => {
              const docs = allDocuments.filter((d) => d.doc.kind === openKind);
              if (docs.length === 0) {
                return <p className="text-xs text-neutral-500">No hay documentos de este tipo.</p>;
              }
              return (
                <ul className="flex flex-col gap-2">
                  {docs.map((d) => (
                    <DocumentRow
                      key={d.doc.id}
                      doc={d.doc}
                      contractId={d.contractId}
                      clientEmail={d.clientEmail}
                      mailerConfigured={mailerConfigured}
                      isVoided={d.isVoided}
                      contextLabel={`${d.contractNumber} — ${d.client}`}
                    />
                  ))}
                </ul>
              );
            })()}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
