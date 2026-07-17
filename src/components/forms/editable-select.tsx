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

  return (
    <Select required={required} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder ?? "Seleccionar..."}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </Select>
  );
}
