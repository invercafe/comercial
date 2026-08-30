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
}: {
  contractId: string;
  lotId: string;
  pssRequired: boolean;
  pssGrams: number | null;
  /** Oldest first — the last active entry is the current gestión's latest attempt. */
  shipments: Shipment[];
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

  const activeShipments = shipments.filter((s) => s.active);
  const latest = activeShipments.length > 0 ? activeShipments[activeShipments.length - 1] : null;
  // Todo lo que no es el intento vigente: intentos rechazados de la gestión
  // actual, más cualquier gestión anterior anulada (archivada).
  const history = shipments.filter((s) => s.id !== latest?.id);
  const today = new Date().toISOString().slice(0, 10);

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
    </>
  );
}
