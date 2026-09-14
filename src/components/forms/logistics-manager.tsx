"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LOGISTICS_STAGES,
  nextLogisticsStage,
  displayLogisticsStatus,
  type LogisticsStage,
} from "@/lib/contract-calculations";

type Evidence = {
  id: string;
  stage: LogisticsStage;
  fileUrl: string | null;
  fileName: string | null;
  textContent: string | null;
  registeredAt: string;
  registeredByName: string;
  active: boolean;
};

type LogisticsLot = {
  id: string;
  lotNumber: number;
  logisticsStatus: LogisticsStage | null;
  fechaEnvioPuerto: string | null;
  fechaZarpe: string | null;
  fechaCierreDocumental: string | null;
  evidence: Evidence[];
};

type LogisticsContract = {
  id: string;
  contractNumber: string;
  clientName: string;
  status: string;
  lots: LogisticsLot[];
};

const STAGE_ACCEPT =
  "application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg";

function DateField({
  contractId,
  lotId,
  field,
  label,
  value,
}: {
  contractId: string;
  lotId: string;
  field: "fechaEnvioPuerto" | "fechaZarpe" | "fechaCierreDocumental";
  label: string;
  value: string | null;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(value ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (draft === (value ?? "")) return;
    setSaving(true);
    await fetch(`/api/contratos/${contractId}/lotes/${lotId}/logistica/fechas`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: draft || null }),
    });
    setSaving(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] text-neutral-500">{label}</label>
      <Input
        type="date"
        value={draft}
        disabled={saving}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        className="w-36"
      />
    </div>
  );
}

function LotStages({ contractId, lot }: { contractId: string; lot: LogisticsLot }) {
  const router = useRouter();
  const [registeringStage, setRegisteringStage] = useState<LogisticsStage | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [textContent, setTextContent] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmingRevert, setConfirmingRevert] = useState(false);
  const [expandedEvidence, setExpandedEvidence] = useState<string | null>(null);

  const upcoming = nextLogisticsStage(lot.logisticsStatus);
  const activeByStage = new Map<LogisticsStage, Evidence[]>();
  for (const e of lot.evidence) {
    if (!e.active) continue;
    const list = activeByStage.get(e.stage) ?? [];
    list.push(e);
    activeByStage.set(e.stage, list);
  }

  async function submitStage(stage: LogisticsStage) {
    if (!file && !textContent.trim()) {
      setError("Adjunta un archivo o pega el texto de la evidencia.");
      return;
    }
    setLoading(true);
    setError("");
    const fd = new FormData();
    fd.append("stage", stage);
    if (file) fd.append("file", file);
    if (textContent.trim()) fd.append("textContent", textContent.trim());
    const res = await fetch(`/api/contratos/${contractId}/lotes/${lot.id}/logistica`, {
      method: "POST",
      body: fd,
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo registrar");
      return;
    }
    setRegisteringStage(null);
    setFile(null);
    setTextContent("");
    router.refresh();
  }

  async function revert() {
    setConfirmingRevert(false);
    setLoading(true);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/${lot.id}/logistica`, {
      method: "DELETE",
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo revertir");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {LOGISTICS_STAGES.map((stage) => {
          const isDone = activeByStage.has(stage);
          const isNext = stage === upcoming;
          const display = displayLogisticsStatus(stage);
          if (isDone) {
            return (
              <Badge key={stage} variant="green" className="text-[10px]">
                {display.label}
              </Badge>
            );
          }
          if (isNext) {
            return (
              <Button
                key={stage}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setRegisteringStage(stage)}
              >
                Registrar {display.label.toLowerCase()}
              </Button>
            );
          }
          return (
            <span key={stage} className="text-[11px] text-neutral-300">
              {display.label}
            </span>
          );
        })}
      </div>

      {registeringStage && (
        <div className="flex w-72 flex-col gap-1.5 rounded-md border border-neutral-200 bg-white p-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => document.getElementById(`logistica-file-${lot.id}`)?.click()}
            >
              {file ? "Cambiar archivo" : "Adjuntar archivo"}
            </Button>
            <span className="truncate text-[11px] text-neutral-500">
              {file ? file.name : "opcional si hay texto"}
            </span>
            <input
              id={`logistica-file-${lot.id}`}
              type="file"
              accept={STAGE_ACCEPT}
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <textarea
            placeholder="O pega aquí el texto de la evidencia"
            value={textContent}
            onChange={(e) => setTextContent(e.target.value)}
            rows={3}
            className="w-full rounded-md border border-neutral-300 px-2 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          />
          {error && <p className="text-[11px] text-red-600">{error}</p>}
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={loading}
              onClick={() => submitStage(registeringStage)}
            >
              {loading ? "Guardando..." : "Guardar"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setRegisteringStage(null);
                setFile(null);
                setTextContent("");
                setError("");
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {lot.logisticsStatus && (
        <div className="flex flex-col gap-1">
          {LOGISTICS_STAGES.filter((s) => activeByStage.has(s)).map((stage) => {
            const items = activeByStage.get(stage)!;
            return (
              <div key={stage} className="flex flex-col gap-0.5">
                {items.map((e) => (
                  <div key={e.id} className="flex items-center gap-2 text-[11px] text-neutral-500">
                    <span className="font-medium text-neutral-600">
                      {displayLogisticsStatus(stage).label}:
                    </span>
                    {e.fileUrl && (
                      <a
                        href={e.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {e.fileName || "Ver archivo"}
                      </a>
                    )}
                    {e.textContent && (
                      <button
                        type="button"
                        className="text-blue-600 hover:underline"
                        onClick={() => setExpandedEvidence((v) => (v === e.id ? null : e.id))}
                      >
                        {expandedEvidence === e.id ? "ocultar texto" : "ver texto"}
                      </button>
                    )}
                    <span className="text-neutral-400">
                      ({e.registeredAt} · {e.registeredByName})
                    </span>
                  </div>
                ))}
                {items.some((e) => expandedEvidence === e.id && e.textContent) && (
                  <p className="max-w-sm whitespace-pre-wrap rounded-md border border-neutral-200 bg-neutral-50 p-2 text-[11px] text-neutral-600">
                    {items.find((e) => e.id === expandedEvidence)?.textContent}
                  </p>
                )}
              </div>
            );
          })}
          {error && !registeringStage && <p className="text-[11px] text-red-600">{error}</p>}
          {confirmingRevert ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-neutral-500">¿Revertir la última etapa completada?</span>
              <button
                type="button"
                disabled={loading}
                className="font-medium text-red-600 hover:underline"
                onClick={revert}
              >
                {loading ? "..." : "Sí, revertir"}
              </button>
              <button
                type="button"
                className="text-neutral-400 hover:underline"
                onClick={() => setConfirmingRevert(false)}
              >
                cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="text-left text-[11px] text-neutral-400 hover:text-red-600 hover:underline"
              onClick={() => setConfirmingRevert(true)}
            >
              Revertir última etapa
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function LogisticsManager({ contracts }: { contracts: LogisticsContract[] }) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Logística</h1>
        <p className="text-sm text-neutral-500">
          Seguimiento del proceso posterior a la Shipping Instruction: booking, instrucción de
          trilla, transporte, despacho y documentos de embarque. Las etapas se completan en
          orden, cada una con su evidencia.
        </p>
      </div>

      {contracts.length === 0 ? (
        <p className="text-sm text-neutral-400">
          No hay lotes con SI registrada todavía. Asigna la SI primero en PSS.
        </p>
      ) : (
        contracts.map((contract) => {
          const isVoided = contract.status === "CANCELADO";
          if (isVoided) {
            return (
              <Card key={contract.id}>
                <CardContent className="flex items-center gap-2 py-4 text-sm">
                  <Link href={`/contratos/${contract.id}`} className="text-blue-600 hover:underline">
                    {contract.contractNumber}
                  </Link>
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-normal text-neutral-500">
                    Anulado
                  </span>
                </CardContent>
              </Card>
            );
          }
          return (
            <Card key={contract.id}>
              <CardHeader>
                <CardTitle>
                  <Link href={`/contratos/${contract.id}`} className="text-blue-600 hover:underline">
                    {contract.contractNumber}
                  </Link>{" "}
                  <span className="font-normal text-neutral-500">— {contract.clientName}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-neutral-500">
                    <tr>
                      <th className="px-4 pb-2 font-medium">Lote</th>
                      <th className="px-4 pb-2 font-medium">Etapas</th>
                      <th className="px-4 pb-2 font-medium">Fecha envío a puerto</th>
                      <th className="px-4 pb-2 font-medium">Fecha zarpe</th>
                      <th className="px-4 pb-2 font-medium">Fecha cierre documental</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contract.lots.map((lot) => (
                      <tr key={lot.id} className="border-t border-neutral-100 align-top">
                        <td className="px-4 py-2 text-neutral-900">#{lot.lotNumber}</td>
                        <td className="px-4 py-2">
                          <LotStages contractId={contract.id} lot={lot} />
                        </td>
                        <td className="px-4 py-2">
                          <DateField
                            contractId={contract.id}
                            lotId={lot.id}
                            field="fechaEnvioPuerto"
                            label=""
                            value={lot.fechaEnvioPuerto}
                          />
                        </td>
                        <td className="px-4 py-2">
                          <DateField
                            contractId={contract.id}
                            lotId={lot.id}
                            field="fechaZarpe"
                            label=""
                            value={lot.fechaZarpe}
                          />
                        </td>
                        <td className="px-4 py-2">
                          <DateField
                            contractId={contract.id}
                            lotId={lot.id}
                            field="fechaCierreDocumental"
                            label=""
                            value={lot.fechaCierreDocumental}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}
