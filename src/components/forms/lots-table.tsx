"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PriceInput } from "@/components/ui/price-input";
import { Select } from "@/components/ui/select";
import { EditableSelect } from "@/components/forms/editable-select";
import { IcoLotNumberAssigner } from "@/components/forms/ico-lot-number-assigner";
import { LotFixationForm } from "@/components/forms/lot-fixation-form";
import { EditFixationForm } from "@/components/forms/edit-fixation-form";
import { CONTAINER_KG_LIMITS, suggestLotUnidades } from "@/lib/contract-calculations";
import { shortCoffeeYear } from "@/lib/coffee-year";
import { cn } from "@/lib/utils";

const pssVariant: Record<string, "gray" | "yellow" | "green" | "red"> = {
  neutral: "gray",
  amber: "yellow",
  green: "green",
  red: "red",
};

type Lot = {
  id: string;
  lotNumber: number;
  type: string;
  unidades: number | null;
  containerSize: string | null;
  port: string | null;
  icoLotNumber: string | null;
  icoCoffeeYear: string | null;
  pssStatus: { label: string; tone: string };
  fixation: { id: string; fixedPrice: number; fixedDate: string } | null;
  blockers: string[];
};

type DistributionRow = {
  lotId?: string;
  lotNumber?: number;
  unidades: string;
  containerSize: string;
  port: string;
  blockers: string[];
};

export function LotsTable({
  contractId,
  contractQuantity,
  contractKgPerUnit,
  contractPort,
  isDiferencial,
  lots,
  readOnly = false,
}: {
  contractId: string;
  contractQuantity: number;
  contractKgPerUnit: number;
  contractPort: string | null;
  isDiferencial: boolean;
  lots: Lot[];
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [editingDistribution, setEditingDistribution] = useState(false);
  const [rows, setRows] = useState<DistributionRow[]>([]);
  const [removedLotIds, setRemovedLotIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [selectedForFixation, setSelectedForFixation] = useState<Set<string>>(new Set());
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkDate, setBulkDate] = useState(new Date().toISOString().slice(0, 10));
  const [bulkFixLoading, setBulkFixLoading] = useState(false);
  const [bulkFixMessage, setBulkFixMessage] = useState("");

  const [selectedForIco, setSelectedForIco] = useState<Set<string>>(new Set());
  const [bulkIcoLoading, setBulkIcoLoading] = useState(false);
  const [bulkIcoMessage, setBulkIcoMessage] = useState("");

  const fisicoLots = lots.filter((l) => l.type === "FISICO");
  const adicionalLots = lots.filter((l) => l.type !== "FISICO");
  const fixableLotIds = isDiferencial
    ? lots.filter((l) => !l.fixation).map((l) => l.id)
    : [];
  const allFixableSelected =
    fixableLotIds.length > 0 && fixableLotIds.every((id) => selectedForFixation.has(id));
  const someFixableSelected =
    !allFixableSelected && fixableLotIds.some((id) => selectedForFixation.has(id));

  const icoAssignableLotIds = lots
    .filter((l) => l.type === "FISICO" && !l.icoLotNumber)
    .map((l) => l.id);
  const allIcoSelected =
    icoAssignableLotIds.length > 0 && icoAssignableLotIds.every((id) => selectedForIco.has(id));
  const someIcoSelected = !allIcoSelected && icoAssignableLotIds.some((id) => selectedForIco.has(id));

  function toggleFixationSelection(lotId: string) {
    setSelectedForFixation((prev) => {
      const next = new Set(prev);
      if (next.has(lotId)) next.delete(lotId);
      else next.add(lotId);
      return next;
    });
  }

  function toggleAllFixationSelection() {
    setSelectedForFixation((prev) => {
      const next = new Set(prev);
      if (allFixableSelected) {
        fixableLotIds.forEach((id) => next.delete(id));
      } else {
        fixableLotIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }

  function clearFixationSelection() {
    setSelectedForFixation(new Set());
    setBulkFixMessage("");
  }

  function toggleIcoSelection(lotId: string) {
    setSelectedForIco((prev) => {
      const next = new Set(prev);
      if (next.has(lotId)) next.delete(lotId);
      else next.add(lotId);
      return next;
    });
  }

  function toggleAllIcoSelection() {
    setSelectedForIco((prev) => {
      const next = new Set(prev);
      if (allIcoSelected) {
        icoAssignableLotIds.forEach((id) => next.delete(id));
      } else {
        icoAssignableLotIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }

  function clearIcoSelection() {
    setSelectedForIco(new Set());
    setBulkIcoMessage("");
  }

  async function applyBulkIco() {
    setBulkIcoLoading(true);
    setBulkIcoMessage("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/ico/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lotIds: Array.from(selectedForIco) }),
    });
    setBulkIcoLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setBulkIcoMessage(typeof data?.error === "string" ? data.error : "No se pudo asignar");
      return;
    }
    const data = await res.json();
    setBulkIcoMessage(
      `Asignados ${data.applied} número${data.applied === 1 ? "" : "s"} ICO` +
        (data.skipped.length > 0 ? ` · ${data.skipped.length} omitido(s)` : "")
    );
    setSelectedForIco(new Set());
    router.refresh();
  }

  async function applyBulkFixation() {
    setBulkFixLoading(true);
    setBulkFixMessage("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/fijaciones/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lotIds: Array.from(selectedForFixation),
        fixedPrice: bulkPrice,
        fixedDate: bulkDate,
      }),
    });
    setBulkFixLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setBulkFixMessage(typeof data?.error === "string" ? data.error : "No se pudo aplicar");
      return;
    }
    const data = await res.json();
    setBulkFixMessage(
      `Fijados ${data.applied} lote${data.applied === 1 ? "" : "s"}` +
        (data.skipped.length > 0 ? ` · ${data.skipped.length} omitido(s)` : "")
    );
    setSelectedForFixation(new Set());
    setBulkPrice("");
    router.refresh();
  }

  function startEditingDistribution() {
    setRows(
      fisicoLots.map((l) => ({
        lotId: l.id,
        lotNumber: l.lotNumber,
        unidades: l.unidades != null ? String(l.unidades) : "",
        containerSize: l.containerSize ?? "",
        port: l.port ?? "",
        blockers: l.blockers,
      }))
    );
    setRemovedLotIds([]);
    setError("");
    setSelectedForFixation(new Set());
    setEditingDistribution(true);
  }

  function updateRow(index: number, patch: Partial<DistributionRow>) {
    setRows((rs) => rs.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function addRow() {
    const suggested = Math.round(suggestLotUnidades(contractKgPerUnit));
    setRows((rs) => [
      ...rs,
      { unidades: suggested > 0 ? String(suggested) : "", containerSize: "", port: "", blockers: [] },
    ]);
  }

  function removeRow(index: number) {
    const row = rows[index];
    if (row.lotId) setRemovedLotIds((ids) => [...ids, row.lotId!]);
    setRows((rs) => rs.filter((_, i) => i !== index));
  }

  const total = rows.reduce((sum, r) => sum + (Number(r.unidades) || 0), 0);
  const totalMatches = Math.abs(total - contractQuantity) < 1e-6;
  const savedTotal = fisicoLots.reduce((sum, l) => sum + (l.unidades ?? 0), 0);
  const savedTotalMatches = Math.abs(savedTotal - contractQuantity) < 1e-6;
  const overweightRow = rows.find((r) => {
    const limit = CONTAINER_KG_LIMITS[r.containerSize];
    if (!limit) return false;
    return (Number(r.unidades) || 0) * contractKgPerUnit > limit;
  });

  async function saveDistribution() {
    setLoading(true);
    setError("");
    const res = await fetch(`/api/contratos/${contractId}/lotes/distribucion`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lots: rows.map((r) => ({
          lotId: r.lotId,
          unidades: Number(r.unidades) || 0,
          containerSize: r.containerSize || undefined,
          port: r.port || undefined,
        })),
        removedLotIds,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo guardar la distribución");
      return;
    }
    setEditingDistribution(false);
    router.refresh();
  }

  function renderIco(lot: Lot) {
    if (lot.type !== "FISICO") return <span className="text-xs text-neutral-400">No aplica</span>;
    if (readOnly) {
      return (
        <span
          className="text-xs text-neutral-600"
          title={
            shortCoffeeYear(lot.icoCoffeeYear)
              ? `Año cafetero ${shortCoffeeYear(lot.icoCoffeeYear)}`
              : undefined
          }
        >
          {lot.icoLotNumber ?? "—"}
        </span>
      );
    }
    return (
      <IcoLotNumberAssigner
        contractId={contractId}
        lotId={lot.id}
        icoLotNumber={lot.icoLotNumber}
        icoCoffeeYear={lot.icoCoffeeYear}
      />
    );
  }

  function renderPss(lot: Lot) {
    if (lot.type !== "FISICO") return <span className="text-xs text-neutral-400">No aplica</span>;
    return (
      <Badge variant={pssVariant[lot.pssStatus.tone]}>{lot.pssStatus.label}</Badge>
    );
  }

  function renderEstado(lot: Lot) {
    if (lot.fixation) {
      return (
        <Badge variant="green">
          Fijado a {lot.fixation.fixedPrice.toFixed(2)} ({lot.fixation.fixedDate})
        </Badge>
      );
    }
    return <Badge variant="gray">Sin fijar</Badge>;
  }

  function renderAccion(lot: Lot) {
    if (readOnly) return null;
    if (lot.fixation) {
      return (
        <EditFixationForm
          contractId={contractId}
          fixationId={lot.fixation.id}
          fixedPrice={lot.fixation.fixedPrice}
          fixedDate={lot.fixation.fixedDate}
        />
      );
    }
    return <LotFixationForm contractId={contractId} lotId={lot.id} />;
  }

  return (
    <div className="flex flex-col gap-3">
      {!readOnly && !editingDistribution && isDiferencial && selectedForFixation.size > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <span className="text-sm font-medium text-neutral-900">
            {selectedForFixation.size} lote{selectedForFixation.size === 1 ? "" : "s"} seleccionado
            {selectedForFixation.size === 1 ? "" : "s"}
          </span>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-neutral-500">Precio</label>
            <PriceInput value={bulkPrice} onChange={setBulkPrice} className="w-28" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-neutral-500">Fecha de fijación</label>
            <Input
              type="date"
              value={bulkDate}
              onChange={(e) => setBulkDate(e.target.value)}
              className="w-40"
            />
          </div>
          <Button
            type="button"
            size="sm"
            disabled={bulkFixLoading || !bulkPrice}
            onClick={applyBulkFixation}
          >
            {bulkFixLoading ? "Aplicando..." : `Fijar ${selectedForFixation.size}`}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={clearFixationSelection}>
            Cancelar selección
          </Button>
        </div>
      )}
      {bulkFixMessage && <p className="text-xs text-neutral-600">{bulkFixMessage}</p>}

      {!readOnly && !editingDistribution && selectedForIco.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <span className="text-sm font-medium text-neutral-900">
            {selectedForIco.size} lote{selectedForIco.size === 1 ? "" : "s"} seleccionado
            {selectedForIco.size === 1 ? "" : "s"}
          </span>
          <Button type="button" size="sm" disabled={bulkIcoLoading} onClick={applyBulkIco}>
            {bulkIcoLoading ? "Asignando..." : `Asignar Nº ICO a ${selectedForIco.size}`}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={clearIcoSelection}>
            Cancelar selección
          </Button>
        </div>
      )}
      {bulkIcoMessage && <p className="text-xs text-neutral-600">{bulkIcoMessage}</p>}

      <table className="w-full text-sm">
      <thead className="text-left text-neutral-500">
        <tr>
          {isDiferencial && (
            <th className="pb-2 font-medium">
              {!readOnly && fixableLotIds.length > 0 && (
                <input
                  type="checkbox"
                  checked={allFixableSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someFixableSelected;
                  }}
                  onChange={toggleAllFixationSelection}
                  title="Seleccionar todos"
                />
              )}
            </th>
          )}
          <th className="pb-2 font-medium">Lote</th>
          <th className="pb-2 font-medium">Tipo</th>
          <th className="pb-2 font-medium">Sacos</th>
          <th className="pb-2 font-medium">Contenedor</th>
          <th className="pb-2 font-medium">Puerto</th>
          <th className="pb-2 font-medium">
            <div className="flex items-center gap-1">
              {!readOnly && icoAssignableLotIds.length > 0 && (
                <input
                  type="checkbox"
                  checked={allIcoSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someIcoSelected;
                  }}
                  onChange={toggleAllIcoSelection}
                  title="Seleccionar todos"
                />
              )}
              Nº ICO
            </div>
          </th>
          <th className="pb-2 font-medium">PSS</th>
          {isDiferencial && <th className="pb-2 font-medium">Estado</th>}
          <th className="pb-2 font-medium">Acción</th>
        </tr>
      </thead>
      <tbody>
        {!editingDistribution &&
          lots.map((lot) => (
            <tr key={lot.id} className="border-t border-neutral-100">
              {isDiferencial && (
                <td className="py-2">
                  {!readOnly && !lot.fixation && (
                    <input
                      type="checkbox"
                      checked={selectedForFixation.has(lot.id)}
                      onChange={() => toggleFixationSelection(lot.id)}
                    />
                  )}
                </td>
              )}
              <td className="py-2 text-neutral-900">#{lot.lotNumber}</td>
              <td className="py-2 text-neutral-600">
                {lot.type === "FISICO" ? "Físico" : "Adicional"}
              </td>
              <td className="py-2 text-neutral-600">
                {lot.type === "FISICO" ? (lot.unidades ?? "—") : "—"}
              </td>
              <td className="py-2 text-neutral-600">
                {lot.type === "FISICO"
                  ? lot.containerSize
                    ? `${lot.containerSize} pies`
                    : "—"
                  : "—"}
              </td>
              <td className="py-2 text-neutral-600">
                {lot.type === "FISICO" ? (
                  lot.port ? (
                    lot.port
                  ) : (
                    <span className="text-neutral-400">{contractPort || "—"} (contrato)</span>
                  )
                ) : (
                  "—"
                )}
              </td>
              <td className="py-2">
                <div className="flex items-center gap-2">
                  {!readOnly && lot.type === "FISICO" && !lot.icoLotNumber && (
                    <input
                      type="checkbox"
                      checked={selectedForIco.has(lot.id)}
                      onChange={() => toggleIcoSelection(lot.id)}
                    />
                  )}
                  {renderIco(lot)}
                </div>
              </td>
              <td className="py-2">{renderPss(lot)}</td>
              {isDiferencial && <td className="py-2 text-neutral-600">{renderEstado(lot)}</td>}
              <td className="py-2">{isDiferencial ? renderAccion(lot) : null}</td>
            </tr>
          ))}

        {editingDistribution &&
          rows.map((row, i) => {
            const lot = row.lotId ? lots.find((l) => l.id === row.lotId) : undefined;
            const kg = (Number(row.unidades) || 0) * contractKgPerUnit;
            const limit = CONTAINER_KG_LIMITS[row.containerSize];
            const overLimit = !!limit && kg > limit;
            return (
              <tr key={row.lotId ?? `new-${i}`} className="border-t border-neutral-100">
                {isDiferencial && <td className="py-1.5"></td>}
                <td className="py-1.5 text-neutral-900">
                  {row.lotNumber ? `#${row.lotNumber}` : "nuevo"}
                </td>
                <td className="py-1.5 text-neutral-600">Físico</td>
                <td className="py-1.5 pr-2">
                  <Input
                    type="number"
                    step="any"
                    className="w-24"
                    value={row.unidades}
                    onChange={(e) => updateRow(i, { unidades: e.target.value })}
                  />
                </td>
                <td className="py-1.5 pr-2">
                  <div className="flex flex-col gap-0.5">
                    <Select
                      className="w-28"
                      value={row.containerSize}
                      onChange={(e) => updateRow(i, { containerSize: e.target.value })}
                    >
                      <option value="">Seleccionar...</option>
                      <option value="20">20 pies</option>
                      <option value="40">40 pies</option>
                    </Select>
                    {limit && (
                      <span className={cn("text-[10px]", overLimit ? "text-red-600" : "text-neutral-400")}>
                        {kg.toFixed(0)} / {limit} kg
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-1.5 pr-2">
                  <EditableSelect
                    category="PORT"
                    value={row.port}
                    onChange={(v) => updateRow(i, { port: v })}
                    placeholder="Puerto del contrato"
                  />
                </td>
                <td className="py-1.5">{lot ? renderIco(lot) : <span className="text-xs text-neutral-400">Guarda primero</span>}</td>
                <td className="py-1.5">{lot ? renderPss(lot) : <span className="text-xs text-neutral-400">—</span>}</td>
                {isDiferencial && (
                  <td className="py-1.5 text-neutral-600">{lot ? renderEstado(lot) : "—"}</td>
                )}
                <td className="py-1.5">
                  {row.blockers.length === 0 && rows.length > 1 ? (
                    <button
                      type="button"
                      className="text-xs text-neutral-400 hover:text-red-600"
                      onClick={() => removeRow(i)}
                    >
                      eliminar
                    </button>
                  ) : (
                    <div className="flex flex-col">
                      <span className="text-xs text-neutral-300">eliminar</span>
                      <span className="text-[10px] text-neutral-400">
                        {row.blockers.length > 0
                          ? `quita antes: ${row.blockers.join(", ")}`
                          : "debe quedar al menos un lote"}
                      </span>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}

        {editingDistribution &&
          adicionalLots.map((lot) => (
            <tr key={lot.id} className="border-t border-neutral-100">
              {isDiferencial && <td className="py-2"></td>}
              <td className="py-2 text-neutral-900">#{lot.lotNumber}</td>
              <td className="py-2 text-neutral-600">Adicional</td>
              <td className="py-2 text-neutral-600">—</td>
              <td className="py-2 text-neutral-600">—</td>
              <td className="py-2 text-neutral-600">—</td>
              <td className="py-2">{renderIco(lot)}</td>
              <td className="py-2">{renderPss(lot)}</td>
              {isDiferencial && <td className="py-2 text-neutral-600">{renderEstado(lot)}</td>}
              <td className="py-2">{isDiferencial ? renderAccion(lot) : null}</td>
            </tr>
          ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={isDiferencial ? 10 : 8} className="pt-3">
            {editingDistribution ? (
              <div className="flex flex-col gap-2 rounded-md border border-neutral-200 p-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    className="text-xs text-blue-600 hover:underline"
                    onClick={addRow}
                  >
                    + Agregar contenedor
                  </button>
                  <span
                    className={cn(
                      "text-sm font-medium",
                      totalMatches ? "text-green-700" : "text-red-600"
                    )}
                  >
                    Total: {total} / {contractQuantity} sacos
                  </span>
                </div>
                {error && <p className="text-xs text-red-600">{error}</p>}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={loading || !totalMatches || !!overweightRow}
                    onClick={saveDistribution}
                  >
                    {loading ? "Guardando..." : "Guardar"}
                  </Button>
                  <button
                    type="button"
                    className="text-xs text-neutral-400"
                    onClick={() => setEditingDistribution(false)}
                  >
                    cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                {!readOnly && (
                  <Button type="button" size="sm" variant="outline" onClick={startEditingDistribution}>
                    Editar distribución
                  </Button>
                )}
                <span
                  className={cn(
                    "text-sm font-medium",
                    savedTotalMatches ? "text-green-700" : "text-red-600"
                  )}
                >
                  Total: {savedTotal} / {contractQuantity} sacos
                </span>
              </div>
            )}
          </td>
        </tr>
      </tfoot>
      </table>
    </div>
  );
}
