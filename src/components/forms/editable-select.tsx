"use client";

import { useEffect, useState } from "react";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function EditableSelect({
  category,
  value,
  onChange,
  placeholder,
  required,
}: {
  category: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [options, setOptions] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [newValue, setNewValue] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadOptions() {
    const res = await fetch(`/api/listas?category=${encodeURIComponent(category)}`);
    if (res.ok) {
      const data: { value: string }[] = await res.json();
      setOptions(data.map((o) => o.value));
    }
  }

  useEffect(() => {
    loadOptions();
  }, [category]);

  async function addOption() {
    if (!newValue.trim()) return;
    setLoading(true);
    const res = await fetch("/api/listas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, value: newValue.trim() }),
    });
    setLoading(false);
    if (res.ok) {
      await loadOptions();
      onChange(newValue.trim());
      setNewValue("");
      setAdding(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <Select
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1"
        >
          <option value="">{placeholder ?? "Seleccionar..."}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </Select>
        <Button type="button" variant="outline" size="sm" onClick={() => setAdding((v) => !v)}>
          + nueva opción
        </Button>
      </div>
      {adding && (
        <div className="flex gap-2">
          <Input
            autoFocus
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Nueva opción"
            className="flex-1"
          />
          <Button type="button" size="sm" disabled={loading} onClick={addOption}>
            {loading ? "..." : "Agregar"}
          </Button>
        </div>
      )}
    </div>
  );
}
