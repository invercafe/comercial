"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { shortCoffeeYear } from "@/lib/coffee-year";

export function IcoLotNumberAssigner({
  contractId,
  lotId,
  icoLotNumber,
  icoCoffeeYear,
  compact = false,
}: {
  contractId: string;
  lotId: string;
  icoLotNumber: string | null;
  icoCoffeeYear?: string | null;
  /** Vista angosta (ej. lista de Contratos): solo el número, sin la
   * palabra "ICO" ni botones visibles — asignar/quitar se hace con click
   * derecho para no ocupar espacio de columna. */
  compact?: boolean;
}) {
  const router = useRouter();
  const [available, setAvailable] = useState<string[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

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

  const coffeeYearTitle = shortCoffeeYear(icoCoffeeYear)
    ? `Año cafetero ${shortCoffeeYear(icoCoffeeYear)}`
    : undefined;

  if (compact) {
    if (editing) {
      return (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <Select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="w-20 font-mono text-xs"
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

    return (
      <div className="relative inline-block">
        <span
          onContextMenu={(e) => {
            e.preventDefault();
            setMenuOpen(true);
          }}
          title={coffeeYearTitle}
          className={cn(
            "cursor-context-menu select-none font-mono text-xs",
            icoLotNumber ? "text-neutral-700" : "text-neutral-400"
          )}
        >
          {icoLotNumber || "—"}
        </span>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute left-0 top-full z-20 mt-1 flex w-36 flex-col overflow-hidden rounded-md border border-neutral-200 bg-white text-xs shadow-md">
              {icoLotNumber ? (
                <button
                  type="button"
                  className="px-3 py-1.5 text-left text-red-600 hover:bg-neutral-100"
                  onClick={() => {
                    setMenuOpen(false);
                    unassign();
                  }}
                >
                  Quitar Nº ICO
                </button>
              ) : (
                <button
                  type="button"
                  className="px-3 py-1.5 text-left hover:bg-neutral-100"
                  onClick={() => {
                    setMenuOpen(false);
                    setEditing(true);
                  }}
                >
                  Asignar Nº ICO
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (icoLotNumber && !editing) {
    return (
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs text-neutral-700" title={coffeeYearTitle}>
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
