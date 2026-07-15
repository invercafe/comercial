"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function ListCategoryManager({
  category,
  label,
  options,
}: {
  category: string;
  label: string;
  options: { id: string; value: string }[];
}) {
  const router = useRouter();
  const [newValue, setNewValue] = useState("");
  const [loading, setLoading] = useState(false);

  async function addOption() {
    if (!newValue.trim()) return;
    setLoading(true);
    await fetch("/api/listas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, value: newValue.trim() }),
    });
    setLoading(false);
    setNewValue("");
    router.refresh();
  }

  async function removeOption(id: string) {
    await fetch(`/api/listas/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-3">
      <p className="mb-2 text-sm font-medium text-neutral-900">{label}</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {options.length === 0 && (
          <p className="text-sm text-neutral-400">Sin opciones todavía.</p>
        )}
        {options.map((o) => (
          <span
            key={o.id}
            className="flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-700"
          >
            {o.value}
            <button
              type="button"
              onClick={() => removeOption(o.id)}
              className="text-neutral-400 hover:text-red-600"
              aria-label={`Eliminar ${o.value}`}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="Nueva opción"
          className="max-w-xs"
        />
        <Button type="button" size="sm" disabled={loading} onClick={addOption}>
          {loading ? "..." : "Agregar"}
        </Button>
      </div>
    </div>
  );
}
