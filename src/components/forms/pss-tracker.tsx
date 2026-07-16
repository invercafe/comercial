"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function PssTracker({
  contractId,
  pssSentDate,
  pssApprovalStatus,
}: {
  contractId: string;
  pssSentDate: string | null;
  pssApprovalStatus: string | null;
}) {
  const router = useRouter();
  const [editingDate, setEditingDate] = useState(false);
  const [date, setDate] = useState(pssSentDate ?? new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function patch(body: Record<string, unknown>, key: string) {
    setLoading(key);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/pss`, {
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
    setEditingDate(false);
    router.refresh();
  }

  if (!pssSentDate && !editingDate) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setEditingDate(true)}>
        Registrar envío
      </Button>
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
        <span className="text-xs text-neutral-500">Enviada {pssSentDate}</span>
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
        pssApprovalStatus === "APROBADO"
          ? "text-xs text-green-700"
          : "text-xs text-red-700"
      }
    >
      {pssApprovalStatus === "APROBADO" ? "Aprobada" : "Rechazada"} ({pssSentDate})
    </span>
  );
}
