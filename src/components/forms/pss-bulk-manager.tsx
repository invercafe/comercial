"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { LotPssTracker } from "@/components/forms/lot-pss-tracker";

type PssLot = {
  id: string;
  lotNumber: number;
  icoLotNumber: string | null;
  pssShipments: {
    id: string;
    sentDate: string;
    dhlTracking: string | null;
    approvalStatus: string | null;
    approvalDate: string | null;
  }[];
};

type PssContract = {
  id: string;
  contractNumber: string;
  clientName: string;
  quality: string | null;
  pssRequired: boolean;
  pssGrams: number | null;
  lots: PssLot[];
};

export function PssBulkManager({ contracts }: { contracts: PssContract[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sentDate, setSentDate] = useState(new Date().toISOString().slice(0, 10));
  const [dhlTracking, setDhlTracking] = useState("");
  const [decision, setDecision] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  function toggle(lotId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(lotId)) next.delete(lotId);
      else next.add(lotId);
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
    setMessage("");
  }

  async function apply() {
    setLoading(true);
    setMessage("");
    const res = await fetch("/api/pss/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lotIds: Array.from(selected),
        sentDate,
        dhlTracking: dhlTracking || undefined,
        approvalStatus: decision || undefined,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setMessage(typeof data?.error === "string" ? data.error : "No se pudo aplicar");
      return;
    }
    const data = await res.json();
    setMessage(
      `Aplicado a ${data.applied} lote${data.applied === 1 ? "" : "s"}` +
        (data.skipped.length > 0 ? ` · ${data.skipped.length} omitido(s)` : "")
    );
    setSelected(new Set());
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">PSS</h1>
        <p className="text-sm text-neutral-500">
          Trazabilidad de muestras de preembarque (preshipment sample) por contenedor/lote
          físico. Selecciona varios lotes para asignarles la misma información de una vez.
        </p>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-0 z-10 flex flex-wrap items-end gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <span className="text-sm font-medium text-neutral-900">
            {selected.size} lote{selected.size === 1 ? "" : "s"} seleccionado
            {selected.size === 1 ? "" : "s"}
          </span>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-neutral-500">Fecha de envío</label>
            <Input
              type="date"
              value={sentDate}
              onChange={(e) => setSentDate(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-neutral-500">Nº guía DHL</label>
            <Input
              type="text"
              value={dhlTracking}
              onChange={(e) => setDhlTracking(e.target.value)}
              placeholder="Opcional"
              className="w-40"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-neutral-500">Decisión</label>
            <Select value={decision} onChange={(e) => setDecision(e.target.value)} className="w-40">
              <option value="">Sin decidir</option>
              <option value="APROBADO">Aprobado</option>
              <option value="RECHAZADO">Rechazado</option>
            </Select>
          </div>
          <Button type="button" disabled={loading} onClick={apply}>
            {loading ? "Aplicando..." : `Aplicar a ${selected.size}`}
          </Button>
          <Button type="button" variant="outline" onClick={clearSelection}>
            Cancelar selección
          </Button>
        </div>
      )}
      {message && <p className="text-xs text-neutral-600">{message}</p>}

      {contracts.length === 0 ? (
        <p className="text-sm text-neutral-400">No hay contratos con lotes físicos todavía.</p>
      ) : (
        contracts.map((contract) => (
          <Card key={contract.id}>
            <CardHeader>
              <CardTitle>
                <Link
                  href={`/contratos/${contract.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {contract.contractNumber}
                </Link>{" "}
                <span className="font-normal text-neutral-500">— {contract.clientName}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-neutral-500">
                  <tr>
                    <th className="px-4 pb-2 font-medium"></th>
                    <th className="px-4 pb-2 font-medium">Lote</th>
                    <th className="px-4 pb-2 font-medium">Nº ICO</th>
                    <th className="px-4 pb-2 font-medium">Calidad</th>
                    <th className="px-4 pb-2 font-medium">Requiere PSS</th>
                    <th className="px-4 pb-2 font-medium">Gramos muestra</th>
                    <th className="px-4 pb-2 font-medium">Envío</th>
                    <th className="px-4 pb-2 font-medium">Guía DHL</th>
                    <th className="px-4 pb-2 font-medium">Aprobación</th>
                  </tr>
                </thead>
                <tbody>
                  {contract.lots.map((lot) => (
                    <tr key={lot.id} className="border-t border-neutral-100">
                      <td className="px-4 py-2">
                        {contract.pssRequired && (
                          <input
                            type="checkbox"
                            checked={selected.has(lot.id)}
                            onChange={() => toggle(lot.id)}
                          />
                        )}
                      </td>
                      <td className="px-4 py-2 text-neutral-900">#{lot.lotNumber}</td>
                      <td className="px-4 py-2 font-mono text-xs text-neutral-500">
                        {lot.icoLotNumber || "—"}
                      </td>
                      <td className="px-4 py-2 text-neutral-600">{contract.quality || "—"}</td>
                      <LotPssTracker
                        contractId={contract.id}
                        lotId={lot.id}
                        pssRequired={contract.pssRequired}
                        pssGrams={contract.pssGrams}
                        shipments={lot.pssShipments}
                      />
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
