"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function FixationApprovalActions({
  contractId,
  fixationId,
}: {
  contractId: string;
  fixationId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<"APROBADO" | "RECHAZADO" | null>(null);
  const [error, setError] = useState("");

  async function decide(decision: "APROBADO" | "RECHAZADO") {
    setLoading(decision);
    setError("");

    const res = await fetch(
      `/api/contratos/${contractId}/fijaciones/${fixationId}/aprobacion`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      }
    );

    setLoading(null);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo resolver");
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-1">
        <Button size="sm" onClick={() => decide("APROBADO")} disabled={loading !== null}>
          {loading === "APROBADO" ? "..." : "Aprobar"}
        </Button>
        <Button
          size="sm"
          variant="destructive"
          onClick={() => decide("RECHAZADO")}
          disabled={loading !== null}
        >
          {loading === "RECHAZADO" ? "..." : "Rechazar"}
        </Button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
