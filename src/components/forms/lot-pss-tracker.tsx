"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function LotPssTracker({
  contractId,
  lotId,
  pssRequired,
  pssGrams,
  pssSentDate,
  pssApprovalStatus,
}: {
  contractId: string;
  lotId: string;
  pssRequired: boolean;
  pssGrams: number | null;
  pssSentDate: string | null;
  pssApprovalStatus: string | null;
}) {
  const router = useRouter();
  const [activating, setActivating] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  const [grams, setGrams] = useState(pssGrams ? String(pssGrams) : "");
  const [date, setDate] = useState(pssSentDate ?? new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function patch(body: Record<string, unknown>, key: string) {
    setLoading(key);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/${lotId}/pss`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setLoading(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo actualizar");
      return;
    }
    setActivating(false);
    setEditingDate(false);
    router.refresh();
  }

  if (!pssRequired) {
    if (activating) {
      return (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Input
              type="number"
              step="any"
              placeholder="Gramos"
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              className="w-24"
            />
            <Button
              type="button"
              size="sm"
              disabled={loading !== null || !grams}
              onClick={() => patch({ pssRequired: true, pssGrams: grams }, "activar")}
            >
              {loading === "activar" ? "..." : "Guardar"}
            </Button>
            <button
              type="button"
              className="text-xs text-neutral-400"
              onClick={() => setActivating(false)}
            >
              cancelar
            </button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      );
    }
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setActivating(true)}>
        Requiere PSS
      </Button>
    );
  }

  if (!pssSentDate && !editingDate) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-xs text-neutral-500">{pssGrams} g</span>
        <Button type="button" size="sm" variant="outline" onClick={() => setEditingDate(true)}>
          Registrar envío
        </Button>
      </div>
    );
  }

  if (editingDate) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-36"
          />
          <Button
            type="button"
            size="sm"
            disabled={loading !== null}
            onClick={() => patch({ pssSentDate: date }, "date")}
          >
            {loading === "date" ? "..." : "Guardar"}
          </Button>
          <button
            type="button"
            className="text-xs text-neutral-400"
            onClick={() => setEditingDate(false)}
          >
            cancelar
          </button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  if (!pssApprovalStatus) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-xs text-neutral-500">
          {pssGrams} g — enviada {pssSentDate}
        </span>
        <div className="flex gap-1">
          <Button
            type="button"
            size="sm"
            disabled={loading !== null}
            onClick={() => patch({ pssApprovalStatus: "APROBADO" }, "aprobar")}
          >
            {loading === "aprobar" ? "..." : "Aprobar"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={loading !== null}
            onClick={() => patch({ pssApprovalStatus: "RECHAZADO" }, "rechazar")}
          >
            {loading === "rechazar" ? "..." : "Rechazar"}
          </Button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <span
      className={
        pssApprovalStatus === "APROBADO" ? "text-xs text-green-700" : "text-xs text-red-700"
      }
    >
      {pssApprovalStatus === "APROBADO" ? "Aprobada" : "Rechazada"} ({pssSentDate}, {pssGrams} g)
    </span>
  );
}
