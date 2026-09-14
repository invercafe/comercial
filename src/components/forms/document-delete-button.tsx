"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function DocumentDeleteButton({
  contractId,
  documentId,
  navigateAfterDelete = false,
}: {
  contractId: string;
  documentId: string;
  /** Cuando se borra el documento que se está viendo (visor), hay que
   * salir de esa página en vez de solo refrescarla — navega al siguiente
   * documento del contrato, o al contrato si no queda ninguno. En listas
   * (repositorio) no aplica: basta con refrescar. */
  navigateAfterDelete?: boolean;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setLoading(true);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/documentos/${documentId}`, {
      method: "DELETE",
    });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo eliminar el documento");
      setConfirming(false);
      return;
    }

    const data = await res.json();
    if (navigateAfterDelete) {
      router.push(
        data.latestDocumentId
          ? `/contratos/documentos/${data.latestDocumentId}`
          : `/contratos/${contractId}`
      );
      router.refresh();
    } else {
      router.refresh();
    }
  }

  if (!confirming) {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          type="button"
          className="text-xs text-red-600 hover:underline"
          onClick={() => setConfirming(true)}
        >
          Eliminar
        </button>
        {error && <span className="text-[11px] text-red-600">{error}</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1 rounded-md border border-red-300 bg-red-50 p-2">
      <span className="text-[11px] text-red-800">
        ¿Eliminar este documento? No se puede deshacer.
      </span>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={loading}
          onClick={handleDelete}
        >
          {loading ? "Eliminando..." : "Sí, eliminar"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
