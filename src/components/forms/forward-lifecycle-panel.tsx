"use client";

import { ForwardLifecycleActions } from "@/components/forms/forward-lifecycle-actions";

type ForwardData = Parameters<typeof ForwardLifecycleActions>[0]["forward"];

/**
 * Panel que se abre al hacer click en el badge "Con forward" de una fila —
 * mantiene la tabla de Treasury compacta (solo el badge) sin perder acceso
 * a Liquidar/Anticipar/Rollover del forward vigente de ese lote.
 */
export function ForwardLifecyclePanel({
  contractNumber,
  lotNumber,
  forwards,
  onClose,
}: {
  contractNumber: string;
  lotNumber: number;
  forwards: ForwardData[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-lg bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900">
            {contractNumber} · Lote #{lotNumber}
          </h2>
          <button
            type="button"
            className="text-neutral-400 hover:text-neutral-900"
            onClick={onClose}
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
        <div className="flex flex-col gap-3">
          {forwards.map((f) => (
            <ForwardLifecycleActions key={f.id} forward={f} />
          ))}
        </div>
      </div>
    </div>
  );
}
