"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Shipment = {
  id: string;
  sentDate: string;
  dhlTracking: string | null;
  approvalStatus: string | null;
  approvalDate: string | null;
  active: boolean;
};

type ShippingInstruction = {
  id: string;
  fileUrl: string | null;
  fileName: string | null;
  textContent: string | null;
  receivedAt: string;
  receivedByName: string;
  active: boolean;
};

function shipmentStatusLabel(s: Shipment) {
  if (s.approvalStatus === "APROBADO") return `Aprobado ${s.approvalDate ?? ""}`.trim();
  if (s.approvalStatus === "RECHAZADO") return `Rechazado ${s.approvalDate ?? ""}`.trim();
  return "Sin decidir";
}

export function LotPssTracker({
  contractId,
  lotId,
  pssRequired,
  pssGrams,
  shipments,
  shippingInstructions,
  readOnly = false,
}: {
  contractId: string;
  lotId: string;
  pssRequired: boolean;
  pssGrams: number | null;
  /** Oldest first — the last active entry is the current gestión's latest attempt. */
  shipments: Shipment[];
  /** Oldest first — igual patrón que shipments. */
  shippingInstructions: ShippingInstruction[];
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [registeringNew, setRegisteringNew] = useState(false);
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));
  const [editingSentDate, setEditingSentDate] = useState(false);
  const [sentDateValue, setSentDateValue] = useState("");
  const [editingDhl, setEditingDhl] = useState(false);
  const [dhl, setDhl] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [confirmingVoid, setConfirmingVoid] = useState(false);
  const [confirmingSameDateDecision, setConfirmingSameDateDecision] = useState<
    "APROBADO" | "RECHAZADO" | null
  >(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [registeringSi, setRegisteringSi] = useState(false);
  const [siFile, setSiFile] = useState<File | null>(null);
  const [siText, setSiText] = useState("");
  const [siError, setSiError] = useState("");
  const [siLoading, setSiLoading] = useState(false);
  const [showSiText, setShowSiText] = useState(false);
  const [confirmingVoidSi, setConfirmingVoidSi] = useState(false);

  const activeShipments = shipments.filter((s) => s.active);
  const latest = activeShipments.length > 0 ? activeShipments[activeShipments.length - 1] : null;
  // Todo lo que no es el intento vigente: intentos rechazados de la gestión
  // actual, más cualquier gestión anterior anulada (archivada).
  const history = shipments.filter((s) => s.id !== latest?.id);
  const today = new Date().toISOString().slice(0, 10);

  const pssApproved = latest?.approvalStatus === "APROBADO";
  // Si el contrato no requiere PSS, no hay nada que aprobar — el lote queda
  // habilitado para la SI igual que si la muestra ya estuviera aprobada.
  const canRegisterSi = pssApproved || !pssRequired;
  const activeSi = shippingInstructions.filter((s) => s.active);
  const latestSi = activeSi.length > 0 ? activeSi[activeSi.length - 1] : null;

  function handleDecisionClick(status: "APROBADO" | "RECHAZADO") {
    if (latest?.sentDate === today && confirmingSameDateDecision !== status) {
      setConfirmingSameDateDecision(status);
      return;
    }
    setConfirmingSameDateDecision(null);
    patchShipment(
      { approvalStatus: status },
      status === "APROBADO" ? "aprobar" : "rechazar"
    );
  }

  async function createShipment() {
    setLoading("nuevo");
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/${lotId}/pss/envios`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sentDate: newDate }),
    });
    setLoading(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo registrar el envío");
      return;
    }
    setRegisteringNew(false);
    router.refresh();
  }

  async function patchShipment(body: Record<string, unknown>, key: string) {
    if (!latest) return;
    setLoading(key);
    setError("");
    const res = await fetch(
      `/api/contratos/${contractId}/lotes/${lotId}/pss/envios/${latest.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    setLoading(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo actualizar");
      return;
    }
    setEditingDhl(false);
    setEditingSentDate(false);
    router.refresh();
  }

  async function voidManagement() {
    setConfirmingVoid(false);
    setLoading("anular");
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/${lotId}/pss/envios`, {
      method: "DELETE",
    });
    setLoading(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo anular");
      return;
    }
    router.refresh();
  }

  async function registerSi() {
    if (!siFile && !siText.trim()) {
      setSiError("Adjunta un archivo o pega el texto de la SI.");
      return;
    }
    setSiLoading(true);
    setSiError("");
    const fd = new FormData();
    if (siFile) fd.append("file", siFile);
    if (siText.trim()) fd.append("textContent", siText.trim());
    const res = await fetch(`/api/contratos/${contractId}/lotes/${lotId}/si`, {
      method: "POST",
      body: fd,
    });
    setSiLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setSiError(typeof data?.error === "string" ? data.error : "No se pudo registrar la SI");
      return;
    }
    setRegisteringSi(false);
    setSiFile(null);
    setSiText("");
    router.refresh();
  }

  async function voidSi() {
    setConfirmingVoidSi(false);
    setSiLoading(true);
    setSiError("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/${lotId}/si`, {
      method: "DELETE",
    });
    setSiLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setSiError(typeof data?.error === "string" ? data.error : "No se pudo anular");
      return;
    }
    router.refresh();
  }

  function renderSi(options: { readOnly: boolean }) {
    if (!canRegisterSi) {
      return <span className="text-xs text-neutral-400">Pendiente aprobación de muestra</span>;
    }

    if (!latestSi) {
      if (options.readOnly) return <span className="text-xs text-neutral-400">—</span>;
      if (!registeringSi) {
        return (
          <Button type="button" size="sm" variant="outline" onClick={() => setRegisteringSi(true)}>
            Registrar SI
          </Button>
        );
      }
      return (
        <div className="flex w-56 flex-col gap-1.5 rounded-md border border-neutral-200 bg-white p-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => document.getElementById(`si-file-${lotId}`)?.click()}
            >
              {siFile ? "Cambiar archivo" : "Adjuntar archivo"}
            </Button>
            <span className="truncate text-[11px] text-neutral-500">
              {siFile ? siFile.name : "opcional"}
            </span>
            <input
              id={`si-file-${lotId}`}
              type="file"
              accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg"
              className="hidden"
              onChange={(e) => setSiFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <textarea
            placeholder="O pega aquí el texto de la SI copiado del correo"
            value={siText}
            onChange={(e) => setSiText(e.target.value)}
            rows={3}
            className="w-full rounded-md border border-neutral-300 px-2 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          />
          {siError && <p className="text-[11px] text-red-600">{siError}</p>}
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={siLoading} onClick={registerSi}>
              {siLoading ? "Guardando..." : "Guardar"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setRegisteringSi(false);
                setSiFile(null);
                setSiText("");
                setSiError("");
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-1">
        <Badge variant="green">Recibida {latestSi.receivedAt}</Badge>
        <span className="text-[11px] text-neutral-400">por {latestSi.receivedByName}</span>
        {latestSi.fileUrl && (
          <a
            href={latestSi.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-left text-xs text-blue-600 hover:underline"
          >
            {latestSi.fileName || "Ver archivo"}
          </a>
        )}
        {latestSi.textContent && (
          <button
            type="button"
            className="text-left text-xs text-blue-600 hover:underline"
            onClick={() => setShowSiText((v) => !v)}
          >
            {showSiText ? "ocultar texto" : "ver texto"}
          </button>
        )}
        {showSiText && latestSi.textContent && (
          <p className="max-w-xs whitespace-pre-wrap rounded-md border border-neutral-200 bg-neutral-50 p-2 text-[11px] text-neutral-600">
            {latestSi.textContent}
          </p>
        )}
        {!options.readOnly &&
          (confirmingVoidSi ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-neutral-500">¿Anular esta SI?</span>
              <button
                type="button"
                disabled={siLoading}
                className="font-medium text-red-600 hover:underline"
                onClick={voidSi}
              >
                {siLoading ? "..." : "Sí, anular"}
              </button>
              <button
                type="button"
                className="text-neutral-400 hover:underline"
                onClick={() => setConfirmingVoidSi(false)}
              >
                cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="text-left text-xs text-neutral-400 hover:text-red-600 hover:underline"
              onClick={() => setConfirmingVoidSi(true)}
            >
              Anular SI
            </button>
          ))}
      </div>
    );
  }

  if (!pssRequired) {
    return (
      <>
        <td className="px-4 py-2 text-xs text-neutral-400">No</td>
        <td className="px-4 py-2 text-xs text-neutral-400">—</td>
        <td className="px-4 py-2 text-xs text-neutral-400">No enviar muestra</td>
        <td className="px-4 py-2 text-xs text-neutral-400">—</td>
        <td className="px-4 py-2">
          <Badge variant="green">Aprobado sin muestra</Badge>
        </td>
        <td className="px-4 py-2">{renderSi({ readOnly })}</td>
      </>
    );
  }

  if (readOnly) {
    const approvalBadge =
      latest?.approvalStatus === "APROBADO" ? (
        <Badge variant="green">
          Aprobado {latest.approvalDate ? `(${latest.approvalDate})` : ""}
        </Badge>
      ) : latest?.approvalStatus === "RECHAZADO" ? (
        <Badge variant="red">
          Rechazado {latest.approvalDate ? `(${latest.approvalDate})` : ""}
        </Badge>
      ) : (
        <span className="text-xs text-neutral-400">Sin decidir</span>
      );
    return (
      <>
        <td className="px-4 py-2 text-xs text-neutral-700">Sí</td>
        <td className="px-4 py-2 text-xs text-neutral-700">{pssGrams ? `${pssGrams} g` : "—"}</td>
        <td className="px-4 py-2">
          {latest ? (
            <Badge variant="green">Enviado {latest.sentDate}</Badge>
          ) : (
            <Badge variant="red">Por enviar</Badge>
          )}
        </td>
        <td className="px-4 py-2 text-xs text-neutral-600">
          {latest?.dhlTracking ? `# ${latest.dhlTracking}` : "—"}
        </td>
        <td className="px-4 py-2">{approvalBadge}</td>
        <td className="px-4 py-2">{renderSi({ readOnly: true })}</td>
      </>
    );
  }

  return (
    <>
      <td className="px-4 py-2 text-xs text-neutral-700">Sí</td>
      <td className="px-4 py-2 text-xs text-neutral-700">{pssGrams ? `${pssGrams} g` : "—"}</td>
      <td className="px-4 py-2">
        {registeringNew ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-36"
              />
              <Button
                type="button"
                size="sm"
                disabled={loading !== null}
                onClick={createShipment}
              >
                {loading === "nuevo" ? "..." : "Guardar"}
              </Button>
              <button
                type="button"
                className="text-xs text-neutral-400"
                onClick={() => setRegisteringNew(false)}
              >
                cancelar
              </button>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
        ) : !latest ? (
          <div className="flex flex-col gap-1">
            <Badge variant="red">Por enviar</Badge>
            <button
              type="button"
              className="text-left text-xs text-blue-600 hover:underline"
              onClick={() => setRegisteringNew(true)}
            >
              Registrar envío
            </button>
          </div>
        ) : editingSentDate ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={sentDateValue}
                onChange={(e) => setSentDateValue(e.target.value)}
                className="w-36"
              />
              <Button
                type="button"
                size="sm"
                disabled={loading !== null}
                onClick={() => patchShipment({ sentDate: sentDateValue }, "fecha")}
              >
                {loading === "fecha" ? "..." : "Guardar"}
              </Button>
              <button
                type="button"
                className="text-xs text-neutral-400"
                onClick={() => setEditingSentDate(false)}
              >
                cancelar
              </button>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSentDateValue(latest.sentDate);
              setEditingSentDate(true);
            }}
          >
            <Badge variant="green">Enviado {latest.sentDate}</Badge>
          </button>
        )}
      </td>
      <td className="px-4 py-2">
        {!latest ? (
          <span className="text-xs text-neutral-400">—</span>
        ) : editingDhl ? (
          <div className="flex items-center gap-2">
            <Input
              type="text"
              placeholder="# guía DHL"
              value={dhl}
              onChange={(e) => setDhl(e.target.value)}
              className="w-32"
            />
            <Button
              type="button"
              size="sm"
              disabled={loading !== null || !dhl}
              onClick={() => patchShipment({ dhlTracking: dhl }, "dhl")}
            >
              {loading === "dhl" ? "..." : "Guardar"}
            </Button>
            <button
              type="button"
              className="text-xs text-neutral-400"
              onClick={() => setEditingDhl(false)}
            >
              cancelar
            </button>
          </div>
        ) : latest.dhlTracking ? (
          <button
            type="button"
            className="text-xs text-neutral-600 hover:underline"
            onClick={() => {
              setDhl(latest.dhlTracking ?? "");
              setEditingDhl(true);
            }}
          >
            # {latest.dhlTracking}
          </button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setDhl("");
              setEditingDhl(true);
            }}
          >
            Cargar guía DHL
          </Button>
        )}
      </td>
      <td className="px-4 py-2">
        <div className="flex flex-col gap-1">
          {!latest ? (
            <span className="text-xs text-neutral-400">—</span>
          ) : latest.approvalStatus === "APROBADO" ? (
            <>
              <Badge variant="green">
                Aprobado {latest.approvalDate ? `(${latest.approvalDate})` : ""}
              </Badge>
              <button
                type="button"
                disabled={loading !== null}
                className="text-left text-xs text-blue-600 hover:underline"
                onClick={() => patchShipment({ approvalStatus: null }, "reversar")}
              >
                {loading === "reversar" ? "..." : "Reversar"}
              </button>
            </>
          ) : latest.approvalStatus === "RECHAZADO" ? (
            <>
              <Badge variant="red">
                Rechazado {latest.approvalDate ? `(${latest.approvalDate})` : ""}
              </Badge>
              {!registeringNew && (
                <button
                  type="button"
                  className="text-left text-xs text-blue-600 hover:underline"
                  onClick={() => setRegisteringNew(true)}
                >
                  Registrar nuevo envío
                </button>
              )}
            </>
          ) : latest.dhlTracking ? (
            <div className="flex flex-col gap-1">
              <div className="flex gap-1">
                <Button
                  type="button"
                  size="sm"
                  disabled={loading !== null}
                  onClick={() => handleDecisionClick("APROBADO")}
                >
                  {loading === "aprobar" ? "..." : "Aprobar"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={loading !== null}
                  onClick={() => handleDecisionClick("RECHAZADO")}
                >
                  {loading === "rechazar" ? "..." : "Rechazar"}
                </Button>
              </div>
              {confirmingSameDateDecision && (
                <div className="flex flex-col gap-1 text-xs">
                  <span className="text-amber-700">
                    El envío es de hoy mismo — verifica que no sea un error.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="font-medium text-blue-600 hover:underline"
                      onClick={() => handleDecisionClick(confirmingSameDateDecision)}
                    >
                      Confirmar igual
                    </button>
                    <button
                      type="button"
                      className="text-neutral-400 hover:underline"
                      onClick={() => setConfirmingSameDateDecision(null)}
                    >
                      cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <span className="text-xs text-neutral-400">Carga la guía DHL para decidir</span>
          )}
          {history.length > 0 && (
            <button
              type="button"
              className="text-left text-xs text-neutral-400 hover:underline"
              onClick={() => setShowHistory((v) => !v)}
            >
              {showHistory ? "ocultar" : "ver"} {history.length} intento
              {history.length === 1 ? "" : "s"} anterior{history.length === 1 ? "" : "es"}
            </button>
          )}
          {showHistory && (
            <ul className="flex flex-col gap-0.5 text-[11px] text-neutral-400">
              {history.map((s) => (
                <li key={s.id}>
                  {!s.active ? "[gestión anulada] " : ""}
                  Enviado {s.sentDate} — {shipmentStatusLabel(s)}
                  {s.dhlTracking ? ` (# ${s.dhlTracking})` : ""}
                </li>
              ))}
            </ul>
          )}
          {latest &&
            (confirmingVoid ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-neutral-500">¿Anular esta gestión? Queda archivada en el historial.</span>
                <button
                  type="button"
                  disabled={loading !== null}
                  className="font-medium text-red-600 hover:underline"
                  onClick={voidManagement}
                >
                  {loading === "anular" ? "..." : "Sí, anular"}
                </button>
                <button
                  type="button"
                  className="text-neutral-400 hover:underline"
                  onClick={() => setConfirmingVoid(false)}
                >
                  cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="text-left text-xs text-neutral-400 hover:text-red-600 hover:underline"
                onClick={() => setConfirmingVoid(true)}
              >
                Anular gestión
              </button>
            ))}
        </div>
      </td>
      <td className="px-4 py-2">{renderSi({ readOnly: false })}</td>
    </>
  );
}
