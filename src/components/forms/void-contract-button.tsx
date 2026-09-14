"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function VoidContractButton({
  contractId,
  canVoid,
  blockedReason,
}: {
  contractId: string;
  canVoid: boolean;
  blockedReason?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleVoid() {
    setLoading(true);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/anular`, { method: "POST" });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo anular el contrato");
      setConfirming(false);
      return;
    }

    setConfirming(false);
    router.refresh();
  }

  if (!canVoid) {
    return (
      <span
        className="cursor-not-allowed text-sm text-neutral-300"
        title={blockedReason ?? "No se puede anular este contrato"}
      >
        Anular contrato
      </span>
    );
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-red-300 bg-red-50 px-2 py-1">
        <span className="text-xs text-red-800">
          ¿Anular este contrato? Se libera el número ICO y las gestiones de PSS quedan
          archivadas.
        </span>
        <button
          type="button"
          className="text-xs font-medium text-red-700 hover:underline disabled:opacity-50"
          disabled={loading}
          onClick={handleVoid}
        >
          {loading ? "Anulando..." : "Sí, anular"}
        </button>
        <button
          type="button"
          className="text-xs text-neutral-500 hover:underline"
          onClick={() => setConfirming(false)}
        >
          Cancelar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-0.5">
      <button
        type="button"
        className="text-sm text-red-600 hover:underline"
        onClick={() => setConfirming(true)}
      >
        Anular contrato
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
