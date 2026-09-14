"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EditableSelect } from "@/components/forms/editable-select";
import {
  ForwardRowEditor,
  type ForwardRowEditorHandle,
  type SharedForwardFields,
} from "@/components/forms/forward-row-editor";

type Row = {
  lotId: string;
  lotNumber: number;
  contractNumber: string;
  covered: boolean;
  target: Parameters<typeof ForwardRowEditor>[0]["target"];
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

const emptyShared: SharedForwardFields = {
  bank: "",
  referenceNumber: "",
  deliveryType: "DELIVERY",
  tradeDate: todayIso(),
  maturityDate: "",
  spotRate: "",
  forwardPoints: "",
  allInRate: "",
  notes: "",
};

/**
 * Popup de registro para los lotes seleccionados: un mini-formulario
 * compartido arriba con "Aplicar a todos" (solo prellena, nunca el monto),
 * y debajo una fila editable e independiente por lote — cada una con su
 * propio Guardar, así que se puede digitar masivo o ajustar uno por uno.
 */
export function ForwardRegistrationModal({ rows, onClose }: { rows: Row[]; onClose: () => void }) {
  const [shared, setShared] = useState<SharedForwardFields>(emptyShared);
  const [presetVersion, setPresetVersion] = useState(0);
  const [touchedAllInRate, setTouchedAllInRate] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const rowRefs = useRef(new Map<string, ForwardRowEditorHandle>());

  const pendingRows = rows.filter((r) => !r.covered);

  async function saveAll() {
    setSavingAll(true);
    for (const r of pendingRows) {
      await rowRefs.current.get(r.lotId)?.save();
    }
    setSavingAll(false);
  }

  function update<K extends keyof SharedForwardFields>(key: K, value: SharedForwardFields[K]) {
    setShared((f) => ({ ...f, [key]: value }));
  }

  function handleRateChange(key: "spotRate" | "forwardPoints", value: string) {
    setShared((f) => {
      const next = { ...f, [key]: value };
      if (!touchedAllInRate) {
        const spot = Number(key === "spotRate" ? value : f.spotRate);
        const points = Number(key === "forwardPoints" ? value : f.forwardPoints);
        if (spot > 0) next.allInRate = (spot + (points || 0)).toFixed(4);
      }
      return next;
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-lg bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-neutral-900">
            Registrar forward — {rows.length} lote{rows.length === 1 ? "" : "s"}
          </h2>
          <button
            type="button"
            className="text-neutral-400 hover:text-neutral-900"
            onClick={onClose}
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-2 border-b border-neutral-200 bg-neutral-50 px-5 py-3">
          <p className="text-xs text-neutral-500">
            Condiciones compartidas (opcional) — el monto USD siempre se calcula por lote.
          </p>
          <div className="flex flex-wrap items-end gap-1.5">
            <div className="w-28">
              <EditableSelect category="BANCO" value={shared.bank} onChange={(v) => update("bank", v)} placeholder="Banco" />
            </div>
            <Select value={shared.deliveryType} onChange={(e) => update("deliveryType", e.target.value)} className="w-24">
              <option value="DELIVERY">Delivery</option>
              <option value="NON_DELIVERY">NDF</option>
            </Select>
            <Input
              type="date"
              title="Fecha negociación"
              value={shared.tradeDate}
              onChange={(e) => update("tradeDate", e.target.value)}
              className="w-32"
            />
            <Input
              type="date"
              title="Fecha vencimiento"
              value={shared.maturityDate}
              onChange={(e) => update("maturityDate", e.target.value)}
              className="w-32"
            />
            <Input
              type="number"
              step="any"
              placeholder="Spot"
              title="Tasa spot"
              value={shared.spotRate}
              onChange={(e) => handleRateChange("spotRate", e.target.value)}
              className="w-20"
            />
            <Input
              type="number"
              step="any"
              placeholder="Puntos"
              title="Puntos fwd"
              value={shared.forwardPoints}
              onChange={(e) => handleRateChange("forwardPoints", e.target.value)}
              className="w-20"
            />
            <Input
              type="number"
              step="any"
              placeholder="Tasa final"
              title="Tasa final"
              value={shared.allInRate}
              onChange={(e) => {
                setTouchedAllInRate(true);
                update("allInRate", e.target.value);
              }}
              className="w-24"
            />
            <Input
              placeholder="Ref."
              title="Referencia"
              value={shared.referenceNumber}
              onChange={(e) => update("referenceNumber", e.target.value)}
              className="w-20"
            />
            <Button type="button" size="sm" variant="outline" onClick={() => setPresetVersion((v) => v + 1)}>
              Aplicar a todos ↓
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto px-5 py-4">
          {rows.map((r) => (
            <div key={r.lotId} className="flex flex-col gap-1 border-b border-neutral-100 pb-3 last:border-0">
              <span className="text-xs font-medium text-neutral-500">
                {r.contractNumber} · Lote #{r.lotNumber}
              </span>
              {r.covered ? (
                <span className="text-xs text-green-700">✓ Registrado</span>
              ) : (
                <ForwardRowEditor
                  key={`${r.lotId}-${presetVersion}`}
                  ref={(el) => {
                    if (el) rowRefs.current.set(r.lotId, el);
                    else rowRefs.current.delete(r.lotId);
                  }}
                  target={r.target}
                  initial={shared}
                />
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-neutral-200 px-5 py-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
          {pendingRows.length > 0 && (
            <Button type="button" disabled={savingAll} onClick={saveAll}>
              {savingAll
                ? "Guardando..."
                : `Guardar todos (${pendingRows.length})`}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
