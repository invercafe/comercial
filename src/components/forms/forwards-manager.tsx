"use client";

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
  suggestedUsd: number;
  forwards: ForwardData[];
};

type ContractData = {
  id: string;
  contractNumber: string;
  client: string;
  fixations: FixationData[];
};

export function ForwardsManager({ contracts }: { contracts: ContractData[] }) {
  if (contracts.length === 0) {
    return <p className="text-sm text-neutral-400">No hay fijaciones aprobadas todavía.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-neutral-900">Treasury</h1>
      {contracts.map((contract) => (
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
                  <th className="pb-2 font-medium">Fecha fijación</th>
                  <th className="pb-2 font-medium">Precio fijado</th>
                  <th className="pb-2 font-medium">USD estimado</th>
                  <th className="pb-2 font-medium">Forward</th>
                </tr>
              </thead>
              <tbody>
                {contract.fixations.map((fixation) => {
                  const current = currentForward(fixation.forwards);
                  return (
                    <tr key={fixation.id} className="border-t border-neutral-100 align-top">
                      <td className="py-2 text-neutral-900">
                        {fixation.lotNumber ? `#${fixation.lotNumber}` : "—"}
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
                        {current ? (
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
