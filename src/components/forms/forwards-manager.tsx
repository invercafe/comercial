"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { activeForwards } from "@/lib/contract-calculations";
import { ForwardRegistrationForm } from "@/components/forms/forward-registration-form";
import { ForwardNoFixationForm } from "@/components/forms/forward-no-fixation-form";
import { ForwardLifecycleActions } from "@/components/forms/forward-lifecycle-actions";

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
  client: string;
  kgPerUnit: number;
  contractPrice: number;
  lots: LotData[];
};

type Filter = "all" | "covered" | "uncovered";

export function ForwardsManager({ contracts }: { contracts: ContractData[] }) {
  const [filter, setFilter] = useState<Filter>("all");

  const visibleContracts = contracts
    .map((contract) => ({
      ...contract,
      lots: contract.lots.filter((lot) => {
        if (filter === "all") return true;
        const covered = activeForwards(lot.forwards).length > 0;
        return filter === "covered" ? covered : !covered;
      }),
    }))
    .filter((contract) => contract.lots.length > 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-900">Treasury</h1>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={filter === "all" ? "primary" : "outline"}
            onClick={() => setFilter("all")}
          >
            Todos
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filter === "covered" ? "primary" : "outline"}
            onClick={() => setFilter("covered")}
          >
            Con forward
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filter === "uncovered" ? "primary" : "outline"}
            onClick={() => setFilter("uncovered")}
          >
            Sin forward
          </Button>
        </div>
      </div>

      {visibleContracts.length === 0 && (
        <p className="text-sm text-neutral-400">No hay lotes que coincidan con el filtro.</p>
      )}

      {visibleContracts.map((contract) => (
        <Card key={contract.id}>
          <CardHeader>
            <CardTitle>
              {contract.contractNumber} — {contract.client}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead className="text-left text-neutral-500">
                <tr>
                  <th className="pb-2 font-medium">Lote</th>
                  <th className="pb-2 font-medium">Nº ICO</th>
                  <th className="pb-2 font-medium">Estado</th>
                  <th className="pb-2 font-medium">USD estimado</th>
                  <th className="pb-2 font-medium">Forward</th>
                </tr>
              </thead>
              <tbody>
                {contract.lots.map((lot) => {
                  const active = activeForwards(lot.forwards);
                  return (
                    <tr key={lot.id} className="border-t border-neutral-100 align-top">
                      <td className="py-2 text-neutral-900">#{lot.lotNumber}</td>
                      <td className="py-2 font-mono text-xs text-neutral-500">
                        {lot.icoLotNumber || "—"}
                      </td>
                      <td className="py-2 text-neutral-600">
                        {lot.fixation
                          ? `Fijado @ ${lot.fixation.fixedPrice.toFixed(2)} (${lot.fixation.fixedDate})`
                          : "Sin fijar"}
                      </td>
                      <td className="py-2 text-neutral-600">
                        {lot.suggestedUsd !== null
                          ? lot.suggestedUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })
                          : "—"}
                      </td>
                      <td className="py-2">
                        <div className="flex flex-col gap-2">
                          {active.map((f) => (
                            <ForwardLifecycleActions key={f.id} forward={f} />
                          ))}
                          {lot.fixation && active.length === 0 && (
                            <ForwardRegistrationForm
                              contractId={contract.id}
                              fixationId={lot.fixation.id}
                              suggestedUsd={lot.suggestedUsd ?? 0}
                            />
                          )}
                          {!lot.fixation && (
                            <ForwardNoFixationForm
                              contractId={contract.id}
                              lotId={lot.id}
                              lotNumber={lot.lotNumber}
                              unidades={lot.unidades}
                              kgPerUnit={contract.kgPerUnit}
                              contractPrice={contract.contractPrice}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
