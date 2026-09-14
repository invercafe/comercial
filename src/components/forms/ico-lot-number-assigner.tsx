"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { shortCoffeeYear } from "@/lib/coffee-year";

export function IcoLotNumberAssigner({
  contractId,
  lotId,
  icoLotNumber,
  icoCoffeeYear,
}: {
  contractId: string;
  lotId: string;
  icoLotNumber: string | null;
  icoCoffeeYear?: string | null;
}) {
  const router = useRouter();
  const [available, setAvailable] = useState<string[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) return;
    fetch("/api/ico-lotes/disponibles")
      .then((res) => res.json())
      .then((data) => {
        setAvailable(data.available ?? []);
        setSelected(data.available?.[0] ?? "");
      });
  }, [editing]);

  async function assign() {
    if (!selected) return;
    setLoading(true);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/${lotId}/ico`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ icoLotNumber: selected }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo asignar");
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function unassign() {
    setLoading(true);
    await fetch(`/api/contratos/${contractId}/lotes/${lotId}/ico`, { method: "DELETE" });
    setLoading(false);
    router.refresh();
  }

  if (icoLotNumber && !editing) {
    return (
      <div className="flex items-center gap-2">
        <span
          className="font-mono text-xs text-neutral-700"
          title={
            shortCoffeeYear(icoCoffeeYear)
              ? `Año cafetero ${shortCoffeeYear(icoCoffeeYear)}`
              : undefined
          }
        >
          ICO {icoLotNumber}
        </span>
        <button
          type="button"
          className="text-xs text-neutral-400 hover:text-red-600"
          onClick={unassign}
          disabled={loading}
        >
          quitar
        </button>
      </div>
    );
  }

  if (!editing) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
        Asignar Nº ICO
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="w-24 font-mono"
        >
          {available.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
        <Button type="button" size="sm" disabled={loading || !selected} onClick={assign}>
          {loading ? "..." : "Asignar"}
        </Button>
        <button
          type="button"
          className="text-xs text-neutral-400"
          onClick={() => setEditing(false)}
        >
          cancelar
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
