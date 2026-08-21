"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Digits and at most one decimal point, capped at 2 decimal digits — the only shape a price can take while typing. */
function normalizePrice(raw: string): string {
  let digits = raw.replace(/[^0-9.]/g, "");
  const firstDot = digits.indexOf(".");
  if (firstDot !== -1) {
    digits =
      digits.slice(0, firstDot + 1) +
      digits.slice(firstDot + 1).replace(/\./g, "").slice(0, 2);
  }
  return digits;
}

/**
 * Price field locked to the "000.00" shape: only digits/one decimal point
 * while typing, and always exactly 2 decimals once you leave the field.
 */
export function PriceInput({
  value,
  onChange,
  placeholder = "0.00",
  required,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingSelection = useRef<number | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const cursor = e.target.selectionStart ?? raw.length;
    const normalized = normalizePrice(raw);
    pendingSelection.current = cursor + (normalized.length - raw.length);
    onChange(normalized);
  }

  function handleBlur() {
    if (value === "" || value === ".") {
      onChange("");
      return;
    }
    const num = Number(value);
    if (!Number.isNaN(num)) onChange(num.toFixed(2));
  }

  useLayoutEffect(() => {
    if (pendingSelection.current !== null && inputRef.current) {
      const pos = Math.max(0, pendingSelection.current);
      inputRef.current.setSelectionRange(pos, pos);
      pendingSelection.current = null;
    }
  }, [value]);

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="decimal"
      placeholder={placeholder}
      required={required}
      value={value}
      onChange={handleChange}
      onBlur={handleBlur}
      className={cn(
        "flex h-9 w-full rounded-md border border-neutral-300 bg-white px-3 py-1 text-sm shadow-sm outline-none placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-neutral-400",
        className
      )}
    />
  );
}
