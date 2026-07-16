"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LotFixationForm({
  contractId,
  lotId,
}: {
  contractId: string;
  lotId: string;
}) {
  const router = useRouter();
  const [fixedPrice, setFixedPrice] = useState("");
  const [fixedDate, setFixedDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch(`/api/contratos/${contractId}/lotes/${lotId}/fijaciones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fixedPrice, fixedDate }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(
        typeof data?.error === "string" ? data.error : "No se pudo registrar la fijación"
      );
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-2">
      <Input
        type="number"
        step="any"
        placeholder="Precio"
        required
        value={fixedPrice}
        onChange={(e) => setFixedPrice(e.target.value)}
        className="w-28"
      />
      <Input
        type="date"
        required
        value={fixedDate}
        onChange={(e) => setFixedDate(e.target.value)}
        className="w-40"
      />
      <Button type="submit" size="sm" disabled={loading}>
        {loading ? "..." : "Fijar"}
      </Button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}
