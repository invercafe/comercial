"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function LotPssTracker({
  contractId,
  lotId,
  pssRequired,
  pssGrams,
  pssSentDate,
  pssDhlTracking,
  pssApprovalStatus,
  pssApprovalDate,
}: {
  contractId: string;
  lotId: string;
  pssRequired: boolean;
  pssGrams: number | null;
  pssSentDate: string | null;
  pssDhlTracking: string | null;
  pssApprovalStatus: string | null;
  pssApprovalDate: string | null;
}) {
  const router = useRouter();
  const [editingDate, setEditingDate] = useState(false);
  const [date, setDate] = useState(pssSentDate ?? new Date().toISOString().slice(0, 10));
  const [editingDhl, setEditingDhl] = useState(false);
  const [dhl, setDhl] = useState(pssDhlTracking ?? "");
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
    setEditingDate(false);
    setEditingDhl(false);
    router.refresh();
  }

  if (!pssRequired) {
    return (
      <>
        <td className="px-4 py-2 text-xs text-neutral-400">No</td>
        <td className="px-4 py-2 text-xs text-neutral-400">—</td>
        <td className="px-4 py-2 text-xs text-neutral-400">—</td>
        <td className="px-4 py-2 text-xs text-neutral-400">—</td>
        <td className="px-4 py-2 text-xs text-neutral-400">—</td>
      </>
    );
  }

  return (
    <>
      <td className="px-4 py-2 text-xs text-neutral-700">Sí</td>
      <td className="px-4 py-2 text-xs text-neutral-700">{pssGrams ? `${pssGrams} g` : "—"}</td>
      <td className="px-4 py-2">
        {editingDate ? (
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
            {error && loading === null && <p className="text-xs text-red-600">{error}</p>}
          </div>
        ) : pssSentDate ? (
          <Badge variant="green">Enviado {pssSentDate}</Badge>
        ) : (
          <div className="flex flex-col gap-1">
            <Badge variant="red">Por enviar</Badge>
            <button
              type="button"
              className="text-left text-xs text-blue-600 hover:underline"
              onClick={() => setEditingDate(true)}
            >
              Registrar envío
            </button>
          </div>
        )}
      </td>
      <td className="px-4 py-2">
        {editingDhl ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Input
                type="text"
                placeholder="# guía DHL"
                value={dhl}
                onChange={(e) => setDhl(e.target.value)}
                className="w-32"
              />
              <Button
                type="button"
                size="sm"
                disabled={loading !== null || !dhl}
                onClick={() => patch({ pssDhlTracking: dhl }, "dhl")}
              >
                {loading === "dhl" ? "..." : "Guardar"}
              </Button>
              <button
                type="button"
                className="text-xs text-neutral-400"
                onClick={() => setEditingDhl(false)}
              >
                cancelar
              </button>
            </div>
          </div>
        ) : pssDhlTracking ? (
          <button
            type="button"
            className="text-xs text-neutral-600 hover:underline"
            onClick={() => setEditingDhl(true)}
          >
            # {pssDhlTracking}
          </button>
        ) : (
          <Button type="button" size="sm" variant="outline" onClick={() => setEditingDhl(true)}>
            Cargar guía DHL
          </Button>
        )}
      </td>
      <td className="px-4 py-2">
        {pssApprovalStatus ? (
          <Badge variant={pssApprovalStatus === "APROBADO" ? "green" : "red"}>
            {pssApprovalStatus === "APROBADO" ? "Aprobado" : "Rechazado"}
            {pssApprovalDate ? ` (${pssApprovalDate})` : ""}
          </Badge>
        ) : pssSentDate ? (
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
        ) : (
          <span className="text-xs text-neutral-400">—</span>
        )}
      </td>
    </>
  );
}
