"use client";

import { Fragment, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { activeForwards } from "@/lib/contract-calculations";
import { ForwardRegistrationModal } from "@/components/forms/forward-registration-modal";
import { ForwardLifecyclePanel } from "@/components/forms/forward-lifecycle-panel";

type ForwardData = {
  id: string;
  status: string;
  bank: string;
  deliveryType: string;
  referenceNumber: string | null;
  tradeDate: string;
  maturityDate: string;
  notionalUsd: number;
  spotRate: number;
  forwardPoints: number;
  allInRate: number;
  settlementDate: string | null;
  settlementRate: number | null;
  estimatedNyPrice: number | null;
  previousForwardId: string | null;
};

type LotData = {
  id: string;
  lotNumber: number;
  icoLotNumber: string | null;
  unidades: number | null;
  fixation: { id: string; fixedPrice: number; fixedDate: string } | null;
  suggestedUsd: number | null;
  forwards: ForwardData[];
};

type ContractData = {
  id: string;
  contractNumber: string;
  buyerRef: string | null;
  client: string;
  kgPerUnit: number;
  contractPrice: number;
  lots: LotData[];
};

type CoverageFilter = "all" | "covered" | "uncovered";

type Row = {
  contract: ContractData;
  lot: LotData;
  active: ForwardData[];
  covered: boolean;
};

export function ForwardsManager({ contracts }: { contracts: ContractData[] }) {
  const [coverageFilter, setCoverageFilter] = useState<CoverageFilter>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [registering, setRegistering] = useState(false);
  const [lifecycleFor, setLifecycleFor] = useState<string | null>(null);

  const rows: Row[] = contracts.flatMap((contract) =>
    contract.lots.map((lot) => {
      const active = activeForwards(lot.forwards);
      return { contract, lot, active, covered: active.length > 0 };
    })
  );

  const searchLower = search.trim().toLowerCase();
  const visibleRows = rows.filter((r) => {
    if (coverageFilter === "covered" && !r.covered) return false;
    if (coverageFilter === "uncovered" && r.covered) return false;
    if (!searchLower) return true;
    return (
      r.contract.contractNumber.toLowerCase().includes(searchLower) ||
      (r.contract.buyerRef ?? "").toLowerCase().includes(searchLower)
    );
  });

  const rowsById = new Map(rows.map((r) => [r.lot.id, r]));

  // Agrupa por referencia de cliente para que la tabla se lea por PO/orden
  // de compra en vez de mezclada — el orden de los grupos sigue el de
  // primera aparición (normalmente por fecha de contrato descendente), pero
  // todas las filas de una misma referencia quedan juntas aunque vengan de
  // contratos distintos o no consecutivos.
  const groups = new Map<string, Row[]>();
  for (const r of visibleRows) {
    const key = r.contract.buyerRef?.trim() || "Sin referencia";
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }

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
  }

  const modalRows =
    registering &&
    Array.from(selected)
      .map((id) => rowsById.get(id))
      .filter((r): r is Row => !!r)
      .map((r) => ({
        lotId: r.lot.id,
        lotNumber: r.lot.lotNumber,
        contractNumber: r.contract.contractNumber,
        covered: r.covered,
        target: r.lot.fixation
          ? ({
              kind: "fijacion" as const,
              contractId: r.contract.id,
              fixationId: r.lot.fixation.id,
              suggestedUsd: r.lot.suggestedUsd ?? 0,
            } as const)
          : ({
              kind: "sin_fijacion" as const,
              contractId: r.contract.id,
              lotId: r.lot.id,
              lotNumber: r.lot.lotNumber,
              unidades: r.lot.unidades,
              kgPerUnit: r.contract.kgPerUnit,
              contractPrice: r.contract.contractPrice,
            } as const),
      }));

  const lifecycleRow = lifecycleFor ? rowsById.get(lifecycleFor) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-neutral-900">Treasury</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="text"
            placeholder="Buscar por Nº contrato o referencia cliente"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
          <Button
            type="button"
            size="sm"
            variant={coverageFilter === "all" ? "primary" : "outline"}
            onClick={() => setCoverageFilter("all")}
          >
            Todos
          </Button>
          <Button
            type="button"
            size="sm"
            variant={coverageFilter === "covered" ? "primary" : "outline"}
            onClick={() => setCoverageFilter("covered")}
          >
            Con forward
          </Button>
          <Button
            type="button"
            size="sm"
            variant={coverageFilter === "uncovered" ? "primary" : "outline"}
            onClick={() => setCoverageFilter("uncovered")}
          >
            Sin forward
          </Button>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-0 z-10 flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 p-3">
          <span className="text-sm font-medium text-neutral-900">
            {selected.size} lote{selected.size === 1 ? "" : "s"} seleccionado
            {selected.size === 1 ? "" : "s"}
          </span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={clearSelection}>
              Cancelar selección
            </Button>
            <Button type="button" size="sm" onClick={() => setRegistering(true)}>
              Registrar forward →
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-3 py-2 font-medium"></th>
              <th className="px-3 py-2 font-medium">Contrato</th>
              <th className="px-3 py-2 font-medium">Cliente</th>
              <th className="px-3 py-2 font-medium">Lote</th>
              <th className="px-3 py-2 font-medium">Nº ICO</th>
              <th className="px-3 py-2 font-medium">Estado fijación</th>
              <th className="px-3 py-2 font-medium">USD estimado</th>
              <th className="px-3 py-2 font-medium">Forward</th>
            </tr>
          </thead>
          <tbody>
            {Array.from(groups.entries()).map(([ref, groupRows]) => {
              const sameClient = groupRows.every((r) => r.contract.client === groupRows[0].contract.client);
              return (
                <Fragment key={ref}>
                  <tr className="border-t-2 border-neutral-200 bg-neutral-50/80">
                    <td colSpan={8} className="px-3 py-1.5 text-xs font-semibold text-neutral-700">
                      Ref. cliente: {ref}
                      {sameClient && (
                        <span className="font-normal text-neutral-400"> — {groupRows[0].contract.client}</span>
                      )}
                    </td>
                  </tr>
                  {groupRows.map((r) => (
                    <tr key={r.lot.id} className="border-t border-neutral-100">
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={selected.has(r.lot.id)}
                          disabled={r.covered}
                          title={r.covered ? "Ya tiene forward activo" : undefined}
                          onChange={() => toggle(r.lot.id)}
                        />
                      </td>
                      <td className="px-3 py-2 text-neutral-900">{r.contract.contractNumber}</td>
                      <td className="px-3 py-2 text-neutral-600">{r.contract.client}</td>
                      <td className="px-3 py-2 text-neutral-900">#{r.lot.lotNumber}</td>
                      <td className="px-3 py-2 font-mono text-xs text-neutral-500">
                        {r.lot.icoLotNumber || "—"}
                      </td>
                      <td className="px-3 py-2 text-neutral-600">
                        {r.lot.fixation
                          ? `Fijado @ ${r.lot.fixation.fixedPrice.toFixed(2)} (${r.lot.fixation.fixedDate})`
                          : "Sin fijar"}
                      </td>
                      <td className="px-3 py-2 text-neutral-600">
                        {r.lot.suggestedUsd !== null
                          ? r.lot.suggestedUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {r.covered ? (
                          <button type="button" onClick={() => setLifecycleFor(r.lot.id)}>
                            <Badge variant="green">Con forward</Badge>
                          </button>
                        ) : (
                          <Badge variant="red">Sin forward</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              );
            })}
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-neutral-400">
                  No hay lotes que coincidan con el filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {registering && modalRows && (
        <ForwardRegistrationModal rows={modalRows} onClose={() => setRegistering(false)} />
      )}

      {lifecycleRow && (
        <ForwardLifecyclePanel
          contractNumber={lifecycleRow.contract.contractNumber}
          lotNumber={lifecycleRow.lot.lotNumber}
          forwards={lifecycleRow.active}
          onClose={() => setLifecycleFor(null)}
        />
      )}
    </div>
  );
}
