"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EditableSelect } from "@/components/forms/editable-select";
import { estimateLotUsdValue } from "@/lib/contract-calculations";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function ForwardNoFixationForm({
  contractId,
  lotId,
  lotNumber,
  unidades,
  kgPerUnit,
  contractPrice,
}: {
  contractId: string;
  lotId: string;
  lotNumber: number;
  unidades: number | null;
  kgPerUnit: number;
  contractPrice: number;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirming" | "editing">("idle");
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
    notionalUsd: "",
    spotRate: "",
    forwardPoints: "",
    allInRate: "",
    notes: "",
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleNyPriceChange(value: string) {
    setForm((f) => {
      const next = { ...f, estimatedNyPrice: value };
      const nyPrice = Number(value);
      if (!touchedNotionalUsd && nyPrice > 0) {
        const usd = estimateLotUsdValue(
          { unidades },
          { kgPerUnit, priceType: "DIFERENCIAL", price: contractPrice },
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch(`/api/contratos/${contractId}/lotes/${lotId}/forward-sin-fijacion`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo registrar el forward");
      return;
    }

    setStep("idle");
    setTouchedNotionalUsd(false);
    setTouchedAllInRate(false);
    setForm({
      estimatedNyPrice: "",
      bank: "",
      referenceNumber: "",
      deliveryType: "DELIVERY",
      tradeDate: todayIso(),
      maturityDate: "",
      notionalUsd: "",
      spotRate: "",
      forwardPoints: "",
      allInRate: "",
      notes: "",
    });
    router.refresh();
  }

  if (step === "idle") {
    return (
      <Button
        type="button"
        size="sm"
        className="bg-amber-500 text-white hover:bg-amber-400"
        onClick={() => setStep("confirming")}
      >
        Registrar forward sin fijación
      </Button>
    );
  }

  if (step === "confirming") {
    return (
      <div className="flex w-72 flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 p-3">
        <p className="text-xs text-amber-800">
          El lote #{lotNumber} no tiene fijación aprobada contra NY. El monto USD será
          solo un estimado. ¿Estás seguro de registrar un forward sin fijación del
          mercado?
        </p>
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={() => setStep("editing")}>
            Sí, continuar
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setStep("idle")}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-80 flex-col gap-2 rounded-md border border-amber-300 p-3"
    >
      <div className="flex flex-col gap-1">
        <Label>Estimado NY (usd cents/lb)</Label>
        <Input
          type="number"
          step="any"
          required
          value={form.estimatedNyPrice}
          onChange={(e) => handleNyPriceChange(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label>Banco</Label>
        <EditableSelect category="BANCO" value={form.bank} onChange={(v) => update("bank", v)} required />
      </div>
      <div className="flex flex-col gap-1">
        <Label>Tipo</Label>
        <Select value={form.deliveryType} onChange={(e) => update("deliveryType", e.target.value)}>
          <option value="DELIVERY">Delivery</option>
          <option value="NON_DELIVERY">Non-delivery (NDF)</option>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <Label>Fecha negociación</Label>
          <Input
            type="date"
            required
            value={form.tradeDate}
            onChange={(e) => update("tradeDate", e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Fecha vencimiento</Label>
          <Input
            type="date"
            required
            value={form.maturityDate}
            onChange={(e) => update("maturityDate", e.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <Label>Monto USD (estimado)</Label>
        <Input
          type="number"
          step="any"
          required
          value={form.notionalUsd}
          onChange={(e) => handleNotionalUsdChange(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col gap-1">
          <Label>Tasa spot</Label>
          <Input
            type="number"
            step="any"
            required
            value={form.spotRate}
            onChange={(e) => handleRateChange("spotRate", e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Puntos fwd</Label>
          <Input
            type="number"
            step="any"
            required
            value={form.forwardPoints}
            onChange={(e) => handleRateChange("forwardPoints", e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Tasa final</Label>
          <Input
            type="number"
            step="any"
            required
            value={form.allInRate}
            onChange={(e) => handleAllInRateChange(e.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <Label>Referencia</Label>
        <Input
          value={form.referenceNumber}
          onChange={(e) => update("referenceNumber", e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label>Notas</Label>
        <Input value={form.notes} onChange={(e) => update("notes", e.target.value)} />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? "Guardando..." : "Guardar"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setStep("idle")}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
