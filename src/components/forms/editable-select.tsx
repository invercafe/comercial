"use client";

import { useEffect, useState } from "react";
import { Select } from "@/components/ui/select";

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

  useEffect(() => {
    async function loadOptions() {
      const res = await fetch(`/api/listas?category=${encodeURIComponent(category)}`);
      if (res.ok) {
        const data: { value: string }[] = await res.json();
        setOptions(data.map((o) => o.value));
      }
    }
    loadOptions();
  }, [category]);

  // Si el valor actual todavía no está entre las opciones administradas (ej.
  // se precargó desde afuera, como al revisar una venta interpretada de un
  // chat), se agrega igual como opción visible — si no, el <select> se vería
  // vacío aunque el valor siga guardado por dentro.
  const displayOptions = value && !options.includes(value) ? [value, ...options] : options;

  return (
    <Select required={required} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder ?? "Seleccionar..."}</option>
      {displayOptions.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </Select>
  );
}
