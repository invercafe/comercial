"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EditableSelect } from "@/components/forms/editable-select";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function ForwardRegistrationForm({
  contractId,
  fixationId,
  suggestedUsd,
}: {
  contractId: string;
  fixationId: string;
  suggestedUsd: number;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [touchedAllInRate, setTouchedAllInRate] = useState(false);

  const [form, setForm] = useState({
    bank: "",
    referenceNumber: "",
    deliveryType: "DELIVERY",
    tradeDate: todayIso(),
    maturityDate: "",
    notionalUsd: suggestedUsd > 0 ? suggestedUsd.toFixed(2) : "",
    spotRate: "",
    forwardPoints: "",
    allInRate: "",
    notes: "",
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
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

    const res = await fetch(`/api/contratos/${contractId}/fijaciones/${fixationId}/forward`, {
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

    router.refresh();
  }

  if (!editing) {
    return (
      <Button type="button" size="sm" variant="destructive" onClick={() => setEditing(true)}>
        Registrar forward
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-80 flex-col gap-2 rounded-md border border-neutral-200 p-3"
    >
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
        <Label>Monto USD</Label>
        <Input
          type="number"
          step="any"
          required
          value={form.notionalUsd}
          onChange={(e) => update("notionalUsd", e.target.value)}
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
        <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
