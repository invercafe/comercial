"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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

const STATUS_OPTIONS = [
  { value: "", label: "Todos los estados" },
  { value: "PENDIENTE", label: "Pendiente" },
  { value: "ENVIADO_CLIENTE", label: "Enviado al cliente" },
  { value: "FIRMADO_CLIENTE", label: "Firmado por cliente" },
  { value: "COMPLETADO", label: "Completado" },
];

const KIND_OPTIONS = [
  { value: "", label: "Todos los tipos" },
  { value: "BORRADOR", label: "Borrador" },
  { value: "FIRMADO_CLIENTE", label: "Firmado por cliente" },
  { value: "FIRMADO_FINAL", label: "Firmado final" },
  { value: "OTRO", label: "Otro" },
];

export function DocumentsRepositoryManager({
  contracts,
  mailerConfigured,
}: {
  contracts: ContractRow[];
  mailerConfigured: boolean;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((c) => {
      if (status && c.signatureStatus !== status) return false;
      if (kind && !c.documents.some((d) => d.kind === kind)) return false;
      if (!q) return true;
      return (
        c.contractNumber.toLowerCase().includes(q) ||
        c.client.toLowerCase().includes(q) ||
        (c.buyerRef ?? "").toLowerCase().includes(q) ||
        c.documents.some((d) => d.fileName.toLowerCase().includes(q))
      );
    });
  }, [contracts, search, status, kind]);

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

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Buscar por contrato, cliente, ref. o archivo"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="max-w-xs">
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Select value={kind} onChange={(e) => setKind(e.target.value)} className="max-w-xs">
          {KIND_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                <th className="px-4 py-2 font-medium">Contrato</th>
                <th className="px-4 py-2 font-medium">Cliente</th>
                <th className="px-4 py-2 font-medium">Ref. cliente</th>
                <th className="px-4 py-2 font-medium">Estado</th>
                <th className="px-4 py-2 font-medium">Último documento</th>
                <th className="px-4 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((contract) => {
                const latest = contract.documents[0] ?? null;
                const isOpen = expanded === contract.id;
                const isVoided = contract.contractStatus === "CANCELADO";
                const statusInfo = displaySignatureStatus(contract.signatureStatus);
                return (
                  <Fragment key={contract.id}>
                    <tr className="border-b border-neutral-100 hover:bg-neutral-50">
                      <td className="px-4 py-2">
                        <Link
                          href={`/contratos/${contract.id}`}
                          className="text-blue-600 hover:underline"
                        >
                          {contract.contractNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-2 text-neutral-700">
                        {contract.client}
                        {isVoided && (
                          <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-normal text-neutral-500">
                            Anulado
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-neutral-500">{contract.buyerRef || "—"}</td>
                      <td className="px-4 py-2">
                        <div className="flex flex-col gap-1">
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                          <div className="flex gap-1.5 text-[11px] text-neutral-400">
                            <span className={contract.sentToClientAt ? "text-green-700" : ""}>
                              {contract.sentToClientAt ? "✓" : "·"} Enviado
                            </span>
                            <span className={contract.clientSignedAt ? "text-green-700" : ""}>
                              {contract.clientSignedAt ? "✓" : "·"} Cliente
                            </span>
                            <span className={contract.ourSignedAt ? "text-green-700" : ""}>
                              {contract.ourSignedAt ? "✓" : "·"} Invercafe
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-neutral-500">
                        {latest ? (
                          <Link
                            href={`/contratos/documentos/${latest.id}`}
                            className="text-blue-600 hover:underline"
                          >
                            {displayDocumentKind(latest.kind)} · {latest.createdAt.slice(0, 10)}
                          </Link>
                        ) : (
                          "Sin documentos"
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {isVoided ? (
                          <span
                            className="cursor-not-allowed text-xs text-neutral-300"
                            title="Este contrato está anulado"
                          >
                            Gestionar
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="text-xs text-blue-600 hover:underline"
                            onClick={() => setExpanded(isOpen ? null : contract.id)}
                          >
                            {isOpen ? "Ocultar" : "Gestionar"}
                          </button>
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-neutral-100 bg-neutral-50">
                        <td colSpan={6} className="px-4 py-4">
                          <div className="flex flex-col gap-3">
                            {contract.documents.length === 0 ? (
                              <p className="text-xs text-neutral-500">
                                Todavía no hay documentos para este contrato.
                              </p>
                            ) : (
                              <ul className="flex flex-col gap-2">
                                {contract.documents.map((doc) => (
                                  <li
                                    key={doc.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-neutral-200 bg-white p-2 text-xs"
                                  >
                                    <div className="flex flex-col gap-0.5">
                                      <span className="font-medium text-neutral-800">
                                        {displayDocumentKind(doc.kind)}
                                        {doc.sentToClientAt && (
                                          <span className="ml-2 rounded-full bg-green-100 px-1.5 py-0.5 text-[10px] font-normal text-green-700">
                                            Enviado
                                          </span>
                                        )}
                                      </span>
                                      <Link
                                        href={`/contratos/documentos/${doc.id}`}
                                        className="text-blue-600 hover:underline"
                                      >
                                        {doc.fileName}
                                      </Link>
                                      <span className="text-neutral-400">
                                        subido por {doc.uploadedByName} · {doc.createdAt.slice(0, 10)}
                                      </span>
                                      {doc.sentToClientAt && (
                                        <span className="text-neutral-400">
                                          enviado a {doc.sentToEmail} el{" "}
                                          {doc.sentToClientAt.slice(0, 10)} por {doc.sentByName}
                                        </span>
                                      )}
                                      {doc.notes && (
                                        <span className="text-neutral-400">{doc.notes}</span>
                                      )}
                                    </div>
                                    {!isVoided && (
                                      <div className="flex items-start gap-2">
                                        <DocumentSendForm
                                          contractId={contract.id}
                                          documentId={doc.id}
                                          suggestedEmail={contract.clientEmail ?? ""}
                                          mailerConfigured={mailerConfigured}
                                        />
                                        <DocumentDeleteButton contractId={contract.id} documentId={doc.id} />
                                      </div>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {isVoided ? (
                              <p className="text-xs text-neutral-400">
                                Este contrato está anulado — no se pueden gestionar sus documentos.
                              </p>
                            ) : (
                              <DocumentUploadForm contractId={contract.id} />
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-sm text-neutral-500">
                    No hay contratos que coincidan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
