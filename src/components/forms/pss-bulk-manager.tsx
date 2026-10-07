"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { LotPssTracker } from "@/components/forms/lot-pss-tracker";
import { shortCoffeeYear } from "@/lib/coffee-year";

type PssLot = {
  id: string;
  lotNumber: number;
  icoLotNumber: string | null;
  icoCoffeeYear: string | null;
  pssShipments: {
    id: string;
    sentDate: string;
    dhlTracking: string | null;
    approvalStatus: string | null;
    approvalDate: string | null;
    active: boolean;
  }[];
  shippingInstructions: {
    id: string;
    fileUrl: string | null;
    fileName: string | null;
    textContent: string | null;
    receivedAt: string;
    receivedByName: string;
    active: boolean;
  }[];
};

function latestActiveShipment(lot: PssLot | undefined) {
  const active = lot?.pssShipments.filter((s) => s.active) ?? [];
  return active.length > 0 ? active[active.length - 1] : null;
}

// Un lote solo necesita "Registrar envío" si nunca se le ha enviado nada
// (sin envío vigente) o si el último intento fue rechazado y toca reenviar
// una muestra nueva. Si ya tiene un envío pendiente o aprobado, esa opción
// no aplica — lo único que queda es decidir la aprobación.
function needsEnvio(lot: PssLot | undefined) {
  const latest = latestActiveShipment(lot);
  return !latest || latest.approvalStatus === "RECHAZADO";
}

type PssContract = {
  id: string;
  contractNumber: string;
  clientName: string;
  quality: string | null;
  pssRequired: boolean;
  pssGrams: number | null;
  status: string;
  lots: PssLot[];
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function PssBulkManager({ contracts }: { contracts: PssContract[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sentDate, setSentDate] = useState(todayIso());
  const [dhlTracking, setDhlTracking] = useState("");
  const [decision, setDecision] = useState("");
  const [confirmingSameDateDecision, setConfirmingSameDateDecision] = useState(false);
  const [loading, setLoading] = useState<"envio" | "decision" | "si" | null>(null);
  const [message, setMessage] = useState("");
  const [siFile, setSiFile] = useState<File | null>(null);
  const [siText, setSiText] = useState("");

  const lotsById = new Map<string, PssLot>();
  const contractByLotId = new Map<string, PssContract>();
  contracts.forEach((c) =>
    c.lots.forEach((l) => {
      lotsById.set(l.id, l);
      contractByLotId.set(l.id, c);
    })
  );

  // Un lote se puede asignar SI en bloque si aún no tiene una activa y ya
  // está habilitado para eso — muestra aprobada, o el contrato no requiere
  // PSS — mismo criterio que canRegisterSi en LotPssTracker.
  function canAssignSi(lotId: string) {
    const lot = lotsById.get(lotId);
    const contract = contractByLotId.get(lotId);
    if (!lot || !contract) return false;
    if (lot.shippingInstructions.some((si) => si.active)) return false;
    return latestActiveShipment(lot)?.approvalStatus === "APROBADO" || !contract.pssRequired;
  }
  const showSiSection = Array.from(selected).some(canAssignSi);

  // El campo Decisión solo se habilita si ya se digitó (o ya existía
  // guardada) la guía DHL de todos los lotes seleccionados — nunca se puede
  // decidir antes de tener la guía.
  const allSelectedHaveDhl =
    selected.size > 0 &&
    Array.from(selected).every((id) => !!latestActiveShipment(lotsById.get(id))?.dhlTracking);
  const decisionEnabled = dhlTracking.trim() !== "" || allSelectedHaveDhl;

  // "Registrar envío" solo se ofrece si al menos uno de los lotes
  // seleccionados todavía lo necesita (sin envío, o el último fue
  // rechazado) — si todos ya tienen un envío vigente, esa opción no aplica.
  const showEnvioSection = Array.from(selected).some(
    (id) => contractByLotId.get(id)?.pssRequired && needsEnvio(lotsById.get(id))
  );

  function toggle(lotId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(lotId)) next.delete(lotId);
      else next.add(lotId);
      return next;
    });
  }

  function toggleAll(lotIds: string[], allSelected: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        lotIds.forEach((id) => next.delete(id));
      } else {
        lotIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
    setConfirmingSameDateDecision(false);
    setMessage("");
  }

  async function submit(body: Record<string, unknown>, key: "envio" | "decision") {
    setLoading(key);
    setMessage("");
    const res = await fetch("/api/pss/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lotIds: Array.from(selected), ...body }),
    });
    setLoading(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setMessage(typeof data?.error === "string" ? data.error : "No se pudo aplicar");
      return;
    }
    const data = await res.json();
    setMessage(
      `Aplicado a ${data.applied} lote${data.applied === 1 ? "" : "s"}` +
        (data.skipped.length > 0 ? ` · ${data.skipped.length} omitido(s)` : "")
    );
    setSelected(new Set());
    router.refresh();
  }

  function applyEnvio() {
    submit({ sentDate, dhlTracking: dhlTracking || undefined }, "envio");
  }

  async function applySiBulk() {
    if (!siFile && !siText.trim()) {
      setMessage("Adjunta un archivo o pega el texto de la SI.");
      return;
    }
    setLoading("si");
    setMessage("");
    const fd = new FormData();
    fd.append("lotIds", JSON.stringify(Array.from(selected)));
    if (siFile) fd.append("file", siFile);
    if (siText.trim()) fd.append("textContent", siText.trim());
    const res = await fetch("/api/contratos/si/bulk", { method: "POST", body: fd });
    setLoading(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setMessage(typeof data?.error === "string" ? data.error : "No se pudo asignar la SI");
      return;
    }
    const data = await res.json();
    setMessage(
      `SI asignada a ${data.applied} lote${data.applied === 1 ? "" : "s"}` +
        (data.skipped.length > 0 ? ` · ${data.skipped.length} omitido(s)` : "")
    );
    setSiFile(null);
    setSiText("");
    setSelected(new Set());
    router.refresh();
  }

  function applyDecision() {
    // Si el envío de alguno de los lotes seleccionados es de hoy mismo,
    // es sospechoso decidir el mismo día — se avisa antes de aplicar.
    const anySameDate = Array.from(selected).some(
      (lotId) => latestActiveShipment(lotsById.get(lotId))?.sentDate === todayIso()
    );
    if (anySameDate && !confirmingSameDateDecision) {
      setConfirmingSameDateDecision(true);
      return;
    }
    setConfirmingSameDateDecision(false);
    submit({ approvalStatus: decision }, "decision");
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">PSS</h1>
        <p className="text-sm text-neutral-500">
          Trazabilidad de muestras de preembarque (preshipment sample) por contenedor/lote
          físico. Selecciona varios lotes para asignarles la misma información de una vez.
        </p>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-0 z-10 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-neutral-900">
              {selected.size} lote{selected.size === 1 ? "" : "s"} seleccionado
              {selected.size === 1 ? "" : "s"}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={clearSelection}>
              Cancelar selección
            </Button>
          </div>

          {showEnvioSection && (
            <div className="flex flex-wrap items-end gap-3 border-t border-blue-100 pt-3">
              <span className="text-xs font-medium text-neutral-500">1. Registrar envío</span>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-neutral-500">Fecha de envío</label>
                <Input
                  type="date"
                  value={sentDate}
                  onChange={(e) => setSentDate(e.target.value)}
                  className="w-40"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-neutral-500">Nº guía DHL</label>
                <Input
                  type="text"
                  value={dhlTracking}
                  onChange={(e) => setDhlTracking(e.target.value)}
                  className="w-40"
                />
              </div>
              <Button type="button" size="sm" disabled={loading !== null} onClick={applyEnvio}>
                {loading === "envio" ? "Guardando..." : "Guardar envío"}
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-end gap-3 border-t border-blue-100 pt-3">
            <span className="text-xs font-medium text-neutral-500">
              {showEnvioSection ? "2. Decidir aprobación" : "Decidir aprobación"}
            </span>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-neutral-500">Decisión</label>
              <Select
                value={decision}
                disabled={!decisionEnabled}
                onChange={(e) => {
                  setDecision(e.target.value);
                  setConfirmingSameDateDecision(false);
                }}
                className="w-40"
              >
                <option value="">Sin decidir</option>
                <option value="APROBADO">Aprobado</option>
                <option value="RECHAZADO">Rechazado</option>
              </Select>
              {!decisionEnabled && (
                <span className="text-[11px] text-neutral-400">
                  Digita la guía DHL antes de decidir
                </span>
              )}
            </div>
            {confirmingSameDateDecision ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="max-w-xs text-amber-700">
                  El envío es de hoy mismo — verifica que no sea un error antes de decidir.
                </span>
                <Button type="button" size="sm" disabled={loading !== null} onClick={applyDecision}>
                  {loading === "decision" ? "..." : "Confirmar igual"}
                </Button>
                <button
                  type="button"
                  className="text-neutral-400 hover:underline"
                  onClick={() => setConfirmingSameDateDecision(false)}
                >
                  cancelar
                </button>
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={loading !== null || !decision}
                onClick={applyDecision}
              >
                {loading === "decision" ? "Aplicando..." : "Aplicar decisión"}
              </Button>
            )}
          </div>

          {showSiSection && (
            <div className="flex flex-wrap items-end gap-3 border-t border-blue-100 pt-3">
              <span className="text-xs font-medium text-neutral-500">Asignar SI</span>
              <div className="flex flex-col gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => document.getElementById("si-bulk-file")?.click()}
                >
                  {siFile ? "Cambiar archivo" : "Adjuntar archivo"}
                </Button>
                <input
                  id="si-bulk-file"
                  type="file"
                  accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => setSiFile(e.target.files?.[0] ?? null)}
                />
                {siFile && <span className="text-[11px] text-neutral-500">{siFile.name}</span>}
              </div>
              <textarea
                placeholder="O pega aquí el texto de la SI (se aplica a todos los lotes seleccionados)"
                value={siText}
                onChange={(e) => setSiText(e.target.value)}
                rows={2}
                className="w-72 rounded-md border border-neutral-300 px-2 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
              />
              <Button type="button" size="sm" disabled={loading !== null} onClick={applySiBulk}>
                {loading === "si" ? "Guardando..." : "Asignar SI a lotes seleccionados"}
              </Button>
            </div>
          )}
        </div>
      )}
      {message && <p className="text-xs text-neutral-600">{message}</p>}

      {contracts.length === 0 ? (
        <p className="text-sm text-neutral-400">No hay contratos con lotes físicos todavía.</p>
      ) : (
        contracts.map((contract) => {
          const isVoided = contract.status === "CANCELADO";
          const selectableLotIds = !isVoided ? contract.lots.map((l) => l.id) : [];
          const allSelected =
            selectableLotIds.length > 0 && selectableLotIds.every((id) => selected.has(id));
          const someSelected =
            !allSelected && selectableLotIds.some((id) => selected.has(id));
          if (isVoided) {
            return (
              <Card key={contract.id} id={`pss-contract-${contract.id}`}>
                <CardContent className="flex items-center gap-2 py-4 text-sm">
                  <Link
                    href={`/contratos/${contract.id}`}
                    className="text-blue-600 hover:underline"
                  >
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
          <Card key={contract.id} id={`pss-contract-${contract.id}`}>
            <CardHeader>
              <CardTitle>
                <Link
                  href={`/contratos/${contract.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {contract.contractNumber}
                </Link>{" "}
                <span className="font-normal text-neutral-500">— {contract.clientName}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-neutral-500">
                  <tr>
                    <th className="px-4 pb-2 font-medium">
                      {selectableLotIds.length > 0 && (
                        <input
                          type="checkbox"
                          checked={allSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someSelected;
                          }}
                          onChange={() => toggleAll(selectableLotIds, allSelected)}
                          title="Seleccionar todos"
                        />
                      )}
                    </th>
                    <th className="px-4 pb-2 font-medium">Lote</th>
                    <th className="px-4 pb-2 font-medium">Nº ICO</th>
                    <th className="px-4 pb-2 font-medium">Calidad</th>
                    <th className="px-4 pb-2 font-medium">Requiere PSS</th>
                    <th className="px-4 pb-2 font-medium">Gramos muestra</th>
                    <th className="px-4 pb-2 font-medium">Envío</th>
                    <th className="px-4 pb-2 font-medium">Guía DHL</th>
                    <th className="px-4 pb-2 font-medium">Aprobación</th>
                    <th className="px-4 pb-2 font-medium">SI (Shipping Instructions)</th>
                  </tr>
                </thead>
                <tbody>
                  {contract.lots.map((lot) => (
                    <tr key={lot.id} className="border-t border-neutral-100">
                      <td className="px-4 py-2">
                        {!isVoided && (
                          <input
                            type="checkbox"
                            checked={selected.has(lot.id)}
                            onChange={() => toggle(lot.id)}
                          />
                        )}
                      </td>
                      <td className="px-4 py-2 text-neutral-900">#{lot.lotNumber}</td>
                      <td
                        className="px-4 py-2 font-mono text-xs text-neutral-500"
                        title={
                          shortCoffeeYear(lot.icoCoffeeYear)
                            ? `Año cafetero ${shortCoffeeYear(lot.icoCoffeeYear)}`
                            : undefined
                        }
                      >
                        {lot.icoLotNumber || "—"}
                      </td>
                      <td className="px-4 py-2 text-neutral-600">{contract.quality || "—"}</td>
                      <LotPssTracker
                        contractId={contract.id}
                        lotId={lot.id}
                        pssRequired={contract.pssRequired}
                        pssGrams={contract.pssGrams}
                        shipments={lot.pssShipments}
                        shippingInstructions={lot.shippingInstructions}
                        readOnly={isVoided}
                      />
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
