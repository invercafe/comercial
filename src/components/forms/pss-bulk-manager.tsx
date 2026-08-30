"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { LotPssTracker } from "@/components/forms/lot-pss-tracker";

type PssLot = {
  id: string;
  lotNumber: number;
  icoLotNumber: string | null;
  pssShipments: {
    id: string;
    sentDate: string;
    dhlTracking: string | null;
    approvalStatus: string | null;
    approvalDate: string | null;
    active: boolean;
  }[];
};

function latestActiveShipment(lot: PssLot | undefined) {
  const active = lot?.pssShipments.filter((s) => s.active) ?? [];
  return active.length > 0 ? active[active.length - 1] : null;
}

type PssContract = {
  id: string;
  contractNumber: string;
  clientName: string;
  quality: string | null;
  pssRequired: boolean;
  pssGrams: number | null;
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
  const [loading, setLoading] = useState<"envio" | "decision" | null>(null);
  const [message, setMessage] = useState("");

  const lotsById = new Map<string, PssLot>();
  contracts.forEach((c) => c.lots.forEach((l) => lotsById.set(l.id, l)));

  // El campo Decisión solo se habilita si ya se digitó (o ya existía
  // guardada) la guía DHL de todos los lotes seleccionados — nunca se puede
  // decidir antes de tener la guía.
  const allSelectedHaveDhl =
    selected.size > 0 &&
    Array.from(selected).every((id) => !!latestActiveShipment(lotsById.get(id))?.dhlTracking);
  const decisionEnabled = dhlTracking.trim() !== "" || allSelectedHaveDhl;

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

          <div className="flex flex-wrap items-end gap-3 border-t border-blue-100 pt-3">
            <span className="text-xs font-medium text-neutral-500">2. Decidir aprobación</span>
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
        </div>
      )}
      {message && <p className="text-xs text-neutral-600">{message}</p>}

      {contracts.length === 0 ? (
        <p className="text-sm text-neutral-400">No hay contratos con lotes físicos todavía.</p>
      ) : (
        contracts.map((contract) => {
          const selectableLotIds = contract.pssRequired ? contract.lots.map((l) => l.id) : [];
          const allSelected =
            selectableLotIds.length > 0 && selectableLotIds.every((id) => selected.has(id));
          const someSelected =
            !allSelected && selectableLotIds.some((id) => selected.has(id));
          return (
          <Card key={contract.id}>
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
                  </tr>
                </thead>
                <tbody>
                  {contract.lots.map((lot) => (
                    <tr key={lot.id} className="border-t border-neutral-100">
                      <td className="px-4 py-2">
                        {contract.pssRequired && (
                          <input
                            type="checkbox"
                            checked={selected.has(lot.id)}
                            onChange={() => toggle(lot.id)}
                          />
                        )}
                      </td>
                      <td className="px-4 py-2 text-neutral-900">#{lot.lotNumber}</td>
                      <td className="px-4 py-2 font-mono text-xs text-neutral-500">
                        {lot.icoLotNumber || "—"}
                      </td>
                      <td className="px-4 py-2 text-neutral-600">{contract.quality || "—"}</td>
                      <LotPssTracker
                        contractId={contract.id}
                        lotId={lot.id}
                        pssRequired={contract.pssRequired}
                        pssGrams={contract.pssGrams}
                        shipments={lot.pssShipments}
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
