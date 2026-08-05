"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function EditFixationForm({
  contractId,
  fixationId,
  fixedPrice,
  fixedDate,
}: {
  contractId: string;
  fixationId: string;
  fixedPrice: number;
  fixedDate: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [price, setPrice] = useState(String(fixedPrice));
  const [date, setDate] = useState(fixedDate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setLoading(true);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/fijaciones/${fixationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fixedPrice: price, fixedDate: date }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo guardar");
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function borrar() {
    setConfirmingDelete(false);
    setLoading(true);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/fijaciones/${fixationId}`, {
      method: "DELETE",
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo borrar");
      return;
    }
    router.refresh();
  }

  if (confirmingDelete) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-500">¿Borrar fijación y dejar el lote sin fijar?</span>
          <button
            type="button"
            disabled={loading}
            className="font-medium text-red-600 hover:underline"
            onClick={borrar}
          >
            {loading ? "..." : "Sí, borrar"}
          </button>
          <button
            type="button"
            className="text-neutral-400 hover:underline"
            onClick={() => setConfirmingDelete(false)}
          >
            cancelar
          </button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  if (!editing) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="text-xs text-blue-600 hover:underline"
            onClick={() => setEditing(true)}
          >
            editar
          </button>
          <button
            type="button"
            className="text-xs text-neutral-400 hover:text-red-600 hover:underline"
            onClick={() => setConfirmingDelete(true)}
          >
            borrar
          </button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Input
          type="number"
          step="any"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-24"
        />
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-36"
        />
        <Button type="button" size="sm" disabled={loading} onClick={save}>
          {loading ? "..." : "Guardar"}
        </Button>
        <button
          type="button"
          className="text-xs text-neutral-400"
          onClick={() => {
            setEditing(false);
            setPrice(String(fixedPrice));
            setDate(fixedDate);
          }}
        >
          cancelar
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
