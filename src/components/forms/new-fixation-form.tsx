"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PriceInput } from "@/components/ui/price-input";

export function NewFixationForm({
  contractId,
  remaining,
  unit,
}: {
  contractId: string;
  remaining: number;
  unit: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    fixedQuantity: "",
    fixedPrice: "",
    fixedDate: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch(`/api/contratos/${contractId}/fijaciones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(
        typeof data?.error === "string" ? data.error : "No se pudo registrar la fijación"
      );
      return;
    }

    setForm({ fixedQuantity: "", fixedPrice: "", fixedDate: form.fixedDate, notes: "" });
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <p className="text-xs text-neutral-500">
        Pendiente por fijar: {remaining} {unit}
      </p>
      <div className="flex flex-col gap-1.5">
        <Label>Cantidad a fijar</Label>
        <Input
          type="number"
          step="any"
          max={remaining}
          required
          value={form.fixedQuantity}
          onChange={(e) => setForm({ ...form, fixedQuantity: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Precio fijado</Label>
        <PriceInput
          required
          value={form.fixedPrice}
          onChange={(v) => setForm({ ...form, fixedPrice: v })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Fecha de fijación</Label>
        <Input
          type="date"
          required
          value={form.fixedDate}
          onChange={(e) => setForm({ ...form, fixedDate: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Notas</Label>
        <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end">
        <Button type="submit" disabled={loading}>
          {loading ? "Guardando..." : "Registrar fijación"}
        </Button>
      </div>
    </form>
  );
}
