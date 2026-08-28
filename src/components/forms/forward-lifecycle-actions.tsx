"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EditableSelect } from "@/components/forms/editable-select";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

type ForwardData = {
  id: string;
  status: string;
  bank: string;
  deliveryType: string;
  referenceNumber: string | null;
  tradeDate: string;
  maturityDate: string;
  notionalUsd: number;
  spotRate: number;
  forwardPoints: number;
  allInRate: number;
  settlementDate: string | null;
  settlementRate: number | null;
  estimatedNyPrice?: number | null;
};

function LiquidarForm({
  forward,
  mode,
  onClose,
}: {
  forward: ForwardData;
  mode: "liquidar" | "anticipar";
  onClose: () => void;
}) {
  const router = useRouter();
  const [settlementDate, setSettlementDate] = useState(
    mode === "anticipar" ? todayIso() : forward.maturityDate
  );
  const [settlementRate, setSettlementRate] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const anticipado = settlementDate < forward.maturityDate;
  const dateMismatch =
    mode === "anticipar" ? !anticipado : anticipado;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (dateMismatch) {
      setError(
        mode === "anticipar"
          ? "Para anticipar, la fecha debe ser anterior al vencimiento. Usa Liquidar si no es así."
          : "Esta fecha es anterior al vencimiento. Usa Anticipar en su lugar."
      );
      return;
    }
    setLoading(true);
    setError("");
    const res = await fetch(`/api/forwards/${forward.id}/liquidar`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settlementDate, settlementRate, notes }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(
        typeof data?.error === "string"
          ? data.error
          : mode === "anticipar"
            ? "No se pudo anticipar"
            : "No se pudo liquidar"
      );
      return;
    }
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-72 flex-col gap-2 rounded-md border border-neutral-200 p-3"
    >
      <div className="flex flex-col gap-1">
        <Label>Fecha de cumplimiento</Label>
        <Input
          type="date"
          required
          value={settlementDate}
          onChange={(e) => setSettlementDate(e.target.value)}
        />
        {anticipado && <span className="text-xs text-amber-600">Cumplimiento anticipado</span>}
      </div>
      <div className="flex flex-col gap-1">
        <Label>Tasa de liquidación</Label>
        <Input
          type="number"
          step="any"
          value={settlementRate}
          onChange={(e) => setSettlementRate(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label>Notas</Label>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? "Guardando..." : mode === "anticipar" ? "Anticipar" : "Liquidar"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function RolloverForm({ forward, onClose }: { forward: ForwardData; onClose: () => void }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [touchedAllInRate, setTouchedAllInRate] = useState(false);

  const [form, setForm] = useState({
    closingRate: "",
    rolloverDate: todayIso(),
    bank: forward.bank,
    referenceNumber: "",
    deliveryType: forward.deliveryType,
    tradeDate: todayIso(),
    maturityDate: "",
    notionalUsd: String(forward.notionalUsd),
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
    const res = await fetch(`/api/forwards/${forward.id}/rollover`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo hacer el rollover");
      return;
    }
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-80 flex-col gap-3 rounded-md border border-neutral-200 p-3"
    >
      <div className="flex flex-col gap-2 border-b border-neutral-100 pb-2">
        <p className="text-xs font-medium text-neutral-500">Cierre del forward actual</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label>Fecha rollover</Label>
            <Input
              type="date"
              required
              value={form.rolloverDate}
              onChange={(e) => update("rolloverDate", e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label>Tasa de cierre</Label>
            <Input
              type="number"
              step="any"
              required
              value={form.closingRate}
              onChange={(e) => update("closingRate", e.target.value)}
            />
          </div>
        </div>
      </div>

      <p className="text-xs font-medium text-neutral-500">Nuevo forward</p>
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
          {loading ? "Guardando..." : "Confirmar rollover"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function ForwardLifecycleActions({ forward }: { forward: ForwardData }) {
  const [action, setAction] = useState<"liquidar" | "anticipar" | "rollover" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const summary = (
    <div className="flex flex-col gap-1 text-xs text-neutral-600">
      <span className="font-medium text-neutral-900">
        {forward.bank} · {forward.allInRate} · vence {forward.maturityDate}
      </span>
      <span>{forward.deliveryType === "DELIVERY" ? "Delivery" : "Non-delivery (NDF)"}</span>
      <span>USD {forward.notionalUsd.toLocaleString()}</span>
      {forward.status === "LIQUIDADO" && forward.settlementDate && (
        <span>
          Liquidado {forward.settlementDate}
          {forward.settlementRate ? ` a ${forward.settlementRate}` : ""}
        </span>
      )}
    </div>
  );

  if (forward.status !== "ACTIVO") {
    return (
      <div className="flex items-start gap-2">
        <div className="flex flex-col gap-1">
          <Badge variant="green">Liquidado</Badge>
          {forward.estimatedNyPrice != null && (
            <Badge variant="yellow">Estimado (sin fijación)</Badge>
          )}
        </div>
        {summary}
      </div>
    );
  }

  if (action === "liquidar") {
    return <LiquidarForm forward={forward} mode="liquidar" onClose={() => setAction(null)} />;
  }
  if (action === "anticipar") {
    return <LiquidarForm forward={forward} mode="anticipar" onClose={() => setAction(null)} />;
  }
  if (action === "rollover") {
    return <RolloverForm forward={forward} onClose={() => setAction(null)} />;
  }

  return (
    <div className="flex items-start gap-2">
      <div className="flex flex-col gap-1">
        <Badge variant="blue">Activo</Badge>
        {forward.estimatedNyPrice != null && (
          <Badge variant="yellow">Estimado (sin fijación)</Badge>
        )}
      </div>
      {summary}
      <div className="relative">
        <button
          type="button"
          aria-label="Acciones del forward"
          onClick={() => setMenuOpen((v) => !v)}
          className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        >
          ⋮
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 z-20 mt-1 flex w-32 flex-col overflow-hidden rounded-md border border-neutral-200 bg-white shadow-md">
              <button
                type="button"
                className="px-3 py-1.5 text-left text-xs hover:bg-neutral-100"
                onClick={() => {
                  setAction("liquidar");
                  setMenuOpen(false);
                }}
              >
                Liquidar
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-left text-xs hover:bg-neutral-100"
                onClick={() => {
                  setAction("anticipar");
                  setMenuOpen(false);
                }}
              >
                Anticipar
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-left text-xs hover:bg-neutral-100"
                onClick={() => {
                  setAction("rollover");
                  setMenuOpen(false);
                }}
              >
                Rollover
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
