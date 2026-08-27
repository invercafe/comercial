"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { currentForward } from "@/lib/contract-calculations";
import { ForwardRegistrationForm } from "@/components/forms/forward-registration-form";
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
  previousForwardId: string | null;
};

type FixationData = {
  id: string;
  fixedQuantity: number;
  fixedPrice: number;
  fixedDate: string;
  lotNumber: number | null;
  lotType: string | null;
  icoLotNumber: string | null;
  suggestedUsd: number;
  forwards: ForwardData[];
};

type ContractData = {
  id: string;
  contractNumber: string;
  client: string;
  fixations: FixationData[];
};

type Filter = "all" | "covered" | "uncovered";

// Los lotes ADICIONAL son solo financieros (sin café físico) y no generan un
// cobro en USD real, así que no aplica registrarles forward. Las fijaciones
// a nivel de contrato (sin lote, lotType null) sí representan café físico.
function isApplicable(fixation: FixationData) {
  return fixation.lotType === null || fixation.lotType === "FISICO";
}

export function ForwardsManager({ contracts }: { contracts: ContractData[] }) {
  const [filter, setFilter] = useState<Filter>("all");

  const visibleContracts = contracts
    .map((contract) => ({
      ...contract,
      fixations: contract.fixations.filter((fixation) => {
        if (filter === "all") return true;
        const applicable = isApplicable(fixation);
        if (!applicable) return false;
        const covered = currentForward(fixation.forwards) !== null;
        return filter === "covered" ? covered : !covered;
      }),
    }))
    .filter((contract) => contract.fixations.length > 0);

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
        <p className="text-sm text-neutral-400">No hay fijaciones que coincidan con el filtro.</p>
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
                  <th className="pb-2 font-medium">Fecha fijación</th>
                  <th className="pb-2 font-medium">Precio fijado</th>
                  <th className="pb-2 font-medium">USD estimado</th>
                  <th className="pb-2 font-medium">Forward</th>
                </tr>
              </thead>
              <tbody>
                {contract.fixations.map((fixation) => {
                  const applicable = isApplicable(fixation);
                  const current = currentForward(fixation.forwards);
                  return (
                    <tr key={fixation.id} className="border-t border-neutral-100 align-top">
                      <td className="py-2 text-neutral-900">
                        {fixation.lotNumber ? `#${fixation.lotNumber}` : "—"}
                      </td>
                      <td className="py-2 font-mono text-xs text-neutral-500">
                        {applicable ? fixation.icoLotNumber || "—" : "No aplica"}
                      </td>
                      <td className="py-2 text-neutral-600">{fixation.fixedDate}</td>
                      <td className="py-2 text-neutral-600">
                        {fixation.fixedPrice.toFixed(2)} usd cents/lb
                      </td>
                      <td className="py-2 text-neutral-600">
                        {fixation.suggestedUsd.toLocaleString(undefined, {
                          maximumFractionDigits: 0,
                        })}
                      </td>
                      <td className="py-2">
                        {!applicable ? (
                          <span className="text-xs text-neutral-400">No aplica</span>
                        ) : current ? (
                          <ForwardLifecycleActions forward={current} />
                        ) : (
                          <ForwardRegistrationForm
                            contractId={contract.id}
                            fixationId={fixation.id}
                            suggestedUsd={fixation.suggestedUsd}
                          />
                        )}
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
