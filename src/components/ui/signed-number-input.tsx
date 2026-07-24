"use client";

import { useLayoutEffect, useRef } from "react";

/** Keeps a leading "+" on any value the user didn't explicitly sign negative themselves. */
function normalizeSigned(raw: string): string {
  if (raw === "" || raw === "-") return raw;
  const negative = raw.trim().startsWith("-");
  let digits = raw.replace(/^[+-]/, "").replace(/[^0-9.]/g, "");
  const firstDot = digits.indexOf(".");
  if (firstDot !== -1) {
    digits = digits.slice(0, firstDot + 1) + digits.slice(firstDot + 1).replace(/\./g, "");
  }
  if (digits === "") return negative ? "-" : "";
  return (negative ? "-" : "+") + digits;
}

export function SignedNumberInput({
  value,
  onChange,
  placeholder,
  required,
  step = 1,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  step?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingSelection = useRef<number | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const cursor = e.target.selectionStart ?? raw.length;
    const normalized = normalizeSigned(raw);
    pendingSelection.current = cursor + (normalized.length - raw.length);
    onChange(normalized);
  }

  useLayoutEffect(() => {
    if (pendingSelection.current !== null && inputRef.current) {
      const pos = Math.max(0, pendingSelection.current);
      inputRef.current.setSelectionRange(pos, pos);
      pendingSelection.current = null;
    }
  }, [value]);

  function adjust(delta: number) {
    const current = value === "" || value === "-" ? 0 : Number(value);
    const next = Math.round((current + delta) * 100) / 100;
    onChange(next >= 0 ? `+${next}` : `${next}`);
  }

  return (
    <div className="flex items-stretch gap-1">
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={handleChange}
        className="flex h-9 w-full rounded-md border border-neutral-300 bg-white px-3 py-1 text-sm shadow-sm outline-none placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-neutral-400"
      />
      <div className="flex w-6 flex-col overflow-hidden rounded-md border border-neutral-300">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => adjust(step)}
          className="flex-1 text-[10px] leading-none text-neutral-600 hover:bg-neutral-100"
        >
          ▲
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={() => adjust(-step)}
          className="flex-1 border-t border-neutral-300 text-[10px] leading-none text-neutral-600 hover:bg-neutral-100"
        >
          ▼
        </button>
      </div>
    </div>
  );
}
