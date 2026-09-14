"use client";

import { forwardRef, useImperativeHandle, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EditableSelect } from "@/components/forms/editable-select";
import { estimateLotUsdValue } from "@/lib/contract-calculations";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

type Target =
  | { kind: "fijacion"; contractId: string; fixationId: string; suggestedUsd: number }
  | {
      kind: "sin_fijacion";
      contractId: string;
      lotId: string;
      lotNumber: number;
      unidades: number | null;
      kgPerUnit: number;
      contractPrice: number;
    };

/** Campos que la selección masiva puede prellenar de una — nunca el monto, que siempre depende del lote. */
export type SharedForwardFields = {
  bank: string;
  referenceNumber: string;
  deliveryType: string;
  tradeDate: string;
  maturityDate: string;
  spotRate: string;
  forwardPoints: string;
  allInRate: string;
  notes: string;
};

export type ForwardRowEditorHandle = { save: () => Promise<void> };

/**
 * Registro de un forward para un solo lote, como una fila compacta de
 * inputs (no un formulario flotante) — pensado para vivir dentro del popup
 * de registro, un lote tras otro, cada uno con su propio botón Guardar.
 * `initial` prellena los campos compartidos (se usa desde "Aplicar a
 * todos"); `onSaved` avisa al padre para refrescar la lista sin depender
 * solo de router.refresh(). El `ref` expone `save()` para que el padre
 * pueda disparar el guardado de todas las filas a la vez ("Guardar
 * todos") — para un lote sin fijación, la primera llamada solo muestra la
 * confirmación (igual que un click manual), hace falta una segunda para
 * que efectivamente registre.
 */
export const ForwardRowEditor = forwardRef<ForwardRowEditorHandle, {
  target: Target;
  initial?: Partial<SharedForwardFields>;
  onSaved?: () => void;
}>(function ForwardRowEditor({ target, initial, onSaved }, ref) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [touchedNotionalUsd, setTouchedNotionalUsd] = useState(false);
  const [touchedAllInRate, setTouchedAllInRate] = useState(false);

  const [form, setForm] = useState({
    estimatedNyPrice: "",
    bank: "",
    referenceNumber: "",
    deliveryType: "DELIVERY",
    tradeDate: todayIso(),
    maturityDate: "",
    notionalUsd: target.kind === "fijacion" && target.suggestedUsd > 0 ? target.suggestedUsd.toFixed(2) : "",
    spotRate: "",
    forwardPoints: "",
    allInRate: "",
    notes: "",
    ...initial,
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleNyPriceChange(value: string) {
    setForm((f) => {
      const next = { ...f, estimatedNyPrice: value };
      const nyPrice = Number(value);
      if (target.kind === "sin_fijacion" && !touchedNotionalUsd && nyPrice > 0) {
        const usd = estimateLotUsdValue(
          { unidades: target.unidades },
          { kgPerUnit: target.kgPerUnit, priceType: "DIFERENCIAL", price: target.contractPrice },
          nyPrice
        );
        next.notionalUsd = usd > 0 ? usd.toFixed(2) : "";
      }
      return next;
    });
  }

  function handleNotionalUsdChange(value: string) {
    setTouchedNotionalUsd(true);
    update("notionalUsd", value);
  }

  function handleRateChange(key: "spotRate" | "forwardPoints", value: string) {
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (!touchedAllInRate) {
        const spot = Number(key === "spotRate" ? value : f.spotRate);
        const points = Number(key === "forwardPoints" ? value : f.forwardPoints);
        if (spot > 0) next.allInRate = (spot + (points || 0)).toFixed(4);
      }
      return next;
    });
  }

  function handleAllInRateChange(value: string) {
    setTouchedAllInRate(true);
    update("allInRate", value);
  }

  async function save() {
    if (target.kind === "sin_fijacion" && !confirming) {
      setConfirming(true);
      return;
    }
    setLoading(true);
    setError("");

    const url =
      target.kind === "fijacion"
        ? `/api/contratos/${target.contractId}/fijaciones/${target.fixationId}/forward`
        : `/api/contratos/${target.contractId}/lotes/${target.lotId}/forward-sin-fijacion`;
    const body =
      target.kind === "fijacion"
        ? {
            bank: form.bank,
            referenceNumber: form.referenceNumber || undefined,
            deliveryType: form.deliveryType,
            tradeDate: form.tradeDate,
            maturityDate: form.maturityDate,
            notionalUsd: form.notionalUsd,
            spotRate: form.spotRate,
            forwardPoints: form.forwardPoints,
            allInRate: form.allInRate,
            notes: form.notes || undefined,
          }
        : { ...form, referenceNumber: form.referenceNumber || undefined, notes: form.notes || undefined };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo registrar el forward");
      return;
    }
    router.refresh();
    onSaved?.();
  }

  useImperativeHandle(ref, () => ({ save }));

  if (target.kind === "sin_fijacion" && confirming) {
    return (
      <div className="flex flex-col gap-1.5 rounded-md border border-amber-300 bg-amber-50 p-2">
        <p className="text-[11px] text-amber-800">
          El lote #{target.lotNumber} no tiene fijación aprobada — el monto USD será solo un
          estimado. ¿Continuar?
        </p>
        <div className="flex gap-2">
          <Button type="button" size="sm" disabled={loading} onClick={save}>
            {loading ? "Guardando..." : "Sí, registrar"}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
        </div>
        {error && <p className="text-[11px] text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-end gap-1.5">
      {target.kind === "sin_fijacion" && (
        <Input
          type="number"
          step="any"
          placeholder="Estimado NY"
          value={form.estimatedNyPrice}
          onChange={(e) => handleNyPriceChange(e.target.value)}
          className="w-24"
        />
      )}
      <div className="w-28">
        <EditableSelect category="BANCO" value={form.bank} onChange={(v) => update("bank", v)} placeholder="Banco" />
      </div>
      <Select
        value={form.deliveryType}
        onChange={(e) => update("deliveryType", e.target.value)}
        className="w-24"
      >
        <option value="DELIVERY">Delivery</option>
        <option value="NON_DELIVERY">NDF</option>
      </Select>
      <Input
        type="date"
        title="Fecha negociación"
        value={form.tradeDate}
        onChange={(e) => update("tradeDate", e.target.value)}
        className="w-32"
      />
      <Input
        type="date"
        title="Fecha vencimiento"
        value={form.maturityDate}
        onChange={(e) => update("maturityDate", e.target.value)}
        className="w-32"
      />
      <Input
        type="number"
        step="any"
        placeholder="Monto USD"
        title="Monto USD"
        value={form.notionalUsd}
        onChange={(e) => handleNotionalUsdChange(e.target.value)}
        className="w-24"
      />
      <Input
        type="number"
        step="any"
        placeholder="Spot"
        title="Tasa spot"
        value={form.spotRate}
        onChange={(e) => handleRateChange("spotRate", e.target.value)}
        className="w-20"
      />
      <Input
        type="number"
        step="any"
        placeholder="Puntos"
        title="Puntos fwd"
        value={form.forwardPoints}
        onChange={(e) => handleRateChange("forwardPoints", e.target.value)}
        className="w-20"
      />
      <Input
        type="number"
        step="any"
        placeholder="Tasa final"
        title="Tasa final"
        value={form.allInRate}
        onChange={(e) => handleAllInRateChange(e.target.value)}
        className="w-24"
      />
      <Input
        placeholder="Ref."
        title="Referencia"
        value={form.referenceNumber}
        onChange={(e) => update("referenceNumber", e.target.value)}
        className="w-20"
      />
      <Button type="button" size="sm" disabled={loading} onClick={save}>
        {loading ? "..." : "Guardar"}
      </Button>
      {error && <p className="w-full text-[11px] text-red-600">{error}</p>}
    </div>
  );
});
