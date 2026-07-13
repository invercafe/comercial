"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ContractApprovalActions({ contractId }: { contractId: string }) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState<"APROBADO" | "RECHAZADO" | null>(null);
  const [error, setError] = useState("");

  async function decide(decision: "APROBADO" | "RECHAZADO") {
    setLoading(decision);
    setError("");

    const res = await fetch(`/api/contratos/${contractId}/aprobacion`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, comment: comment || undefined }),
    });

    setLoading(null);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo resolver la aprobación");
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-yellow-200 bg-yellow-50 p-3">
      <p className="text-sm text-neutral-700">Este contrato está pendiente de aprobación.</p>
      <Input
        placeholder="Comentario (opcional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={() => decide("APROBADO")}
          disabled={loading !== null}
        >
          {loading === "APROBADO" ? "Aprobando..." : "Aprobar"}
        </Button>
        <Button
          size="sm"
          variant="destructive"
          onClick={() => decide("RECHAZADO")}
          disabled={loading !== null}
        >
          {loading === "RECHAZADO" ? "Rechazando..." : "Rechazar"}
        </Button>
      </div>
    </div>
  );
}
