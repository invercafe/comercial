import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  calculateContractTotals,
  activeForwards,
  displayContractStatus,
  formatDiferencial,
  summarizePssStatus,
} from "@/lib/contract-calculations";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NewFixationForm } from "@/components/forms/new-fixation-form";
import { EditFixationForm } from "@/components/forms/edit-fixation-form";
import { LotsTable } from "@/components/forms/lots-table";

const pssVariant: Record<string, "gray" | "yellow" | "green" | "red"> = {
  neutral: "gray",
  amber: "yellow",
  green: "green",
  red: "red",
};

export default async function ContratoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const contract = await prisma.contract.findUnique({
    where: { id },
    include: {
      fixations: { orderBy: { fixedDate: "asc" }, include: { forwards: true } },
      lots: {
        include: {
          fixations: true,
          pssShipments: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { lotNumber: "asc" },
      },
      buyerRefHistory: { orderBy: { validFrom: "desc" }, include: { changedBy: true } },
    },
  });

  if (!contract) notFound();

  const isDiferencial = contract.priceType === "DIFERENCIAL";
  const hasLots = contract.lots.length > 0;
  const fixations = contract.fixations.filter((f) => f.approvalStatus !== "RECHAZADO");

  const lotFixations = contract.lots
    .flatMap((l) => l.fixations)
    .filter((f) => f.approvalStatus !== "RECHAZADO");
  const weightedAverage =
    lotFixations.length > 0
      ? lotFixations.reduce((sum, f) => sum + f.fixedPrice, 0) / lotFixations.length
      : null;
  const invoiceTotal = weightedAverage !== null ? weightedAverage + contract.price : null;

  const fixedQuantity = fixations.reduce((sum, f) => sum + f.fixedQuantity, 0);
  const remaining = contract.quantity - fixedQuantity;

  const totals = calculateContractTotals({
    quantity: contract.quantity,
    kgPerUnit: contract.kgPerUnit,
    additionalLotsFx: contract.additionalLotsFx,
  });

  const pssStatus = summarizePssStatus(contract.pssRequired, contract.lots);

  const approvedFixations = contract.fixations.filter((f) => f.approvalStatus === "APROBADO");
  const coveredFixations = approvedFixations.filter((f) => activeForwards(f.forwards).length > 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">
            {contract.contractNumber}
          </h1>
          <p className="text-sm text-neutral-500">
            {contract.client}
            {contract.clientFinal && (
              <span className="text-neutral-400"> · cliente final: {contract.clientFinal}</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={displayContractStatus(contract.status).variant}>
            {displayContractStatus(contract.status).label}
          </Badge>
          <Link
            href={`/contratos/${contract.id}/editar`}
            className="text-sm text-blue-600 hover:underline"
          >
            Editar
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Calidad</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.quality || "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Cantidad</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.quantity} unidades × {contract.kgPerUnit} kg = {totals.totalKg.toLocaleString()} kg
            <br />
            <span className="text-neutral-500">
              ({totals.equiBags70kg.toFixed(1)} sacos de 70kg)
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Precio</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.priceType === "FIJO"
              ? `Fijo: ${contract.price.toFixed(2)} usd cents/lb`
              : `Diferencial: ${formatDiferencial(contract.price)} usd cents/lb`}
            {isDiferencial && contract.futurePosition && (
              <>
                <br />
                <span className="text-neutral-500">vs. NY {contract.futurePosition}</span>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              {isDiferencial ? (hasLots ? "Lotes fijados / pendientes" : "Fijado / Pendiente") : "Empaque"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {isDiferencial
              ? hasLots
                ? `${lotFixations.length} / ${contract.lots.length - lotFixations.length}`
                : `${fixedQuantity} / ${remaining} unidades`
              : contract.packingType || "—"}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Card>
          <CardHeader>
            <CardTitle>Certificación</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.cert || "—"} {contract.certGroup ? `(${contract.certGroup})` : ""}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Puerto de embarque</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.port || "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Mes de embarque</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.shippingMonth
              ? `${contract.shippingMonth} (${
                  contract.shippingHalf === "1"
                    ? "1H"
                    : contract.shippingHalf === "2"
                      ? "2H"
                      : "Full"
                })`
              : "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Broker</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.broker || "—"}
          </CardContent>
        </Card>
        {(contract.buyerRef || contract.buyerRefHistory.length > 0) && (
          <Card>
            <CardHeader>
              <CardTitle>Buyer ref</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-neutral-900">
              <div className="flex flex-col gap-1">
                <span>{contract.buyerRef || "—"}</span>
                {contract.buyerRefHistory.length > 1 && (
                  <details className="text-xs text-neutral-500">
                    <summary className="cursor-pointer hover:underline">
                      ver historial ({contract.buyerRefHistory.length})
                    </summary>
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {contract.buyerRefHistory.map((h) => (
                        <li key={h.id}>
                          {h.reference} — {h.changedBy.name},{" "}
                          {h.validFrom.toISOString().slice(0, 10)}
                          {h.validTo ? ` a ${h.validTo.toISOString().slice(0, 10)}` : " (vigente)"}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>PSS</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            <div className="flex flex-col gap-1.5">
              <Badge variant={pssVariant[pssStatus.tone]}>{pssStatus.label}</Badge>
              {contract.pssRequired && contract.pssGrams && (
                <span className="text-xs text-neutral-500">{contract.pssGrams} g</span>
              )}
              <Link href="/pss" className="text-xs text-blue-600 hover:underline">
                Gestionar en PSS →
              </Link>
            </div>
          </CardContent>
        </Card>
        {isDiferencial && approvedFixations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Cobertura FX</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-neutral-900">
              <div className="flex flex-col gap-1.5">
                <Badge variant={coveredFixations.length >= approvedFixations.length ? "green" : "orange"}>
                  {coveredFixations.length} / {approvedFixations.length} cubiertos
                </Badge>
                <Link href="/treasury" className="text-xs text-blue-600 hover:underline">
                  Gestionar en Treasury →
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {contract.pdfUrl && (
        <a
          href={contract.pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-blue-600 hover:underline"
        >
          Ver PDF del contrato
        </a>
      )}

      {hasLots && (
        <>
          {isDiferencial && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Promedio ponderado</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-neutral-900">
                  {weightedAverage !== null ? `${weightedAverage.toFixed(2)} usd cents/lb` : "—"}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Diferencial</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-neutral-900">
                  {formatDiferencial(contract.price)} usd cents/lb
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Total factura</CardTitle>
                </CardHeader>
                <CardContent className="text-sm font-medium text-neutral-900">
                  {invoiceTotal !== null ? `${invoiceTotal.toFixed(2)} usd cents/lb` : "—"}
                </CardContent>
              </Card>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Lotes</CardTitle>
            </CardHeader>
            <CardContent>
              <LotsTable
                contractId={contract.id}
                contractQuantity={contract.quantity}
                contractKgPerUnit={contract.kgPerUnit}
                contractPort={contract.port}
                isDiferencial={isDiferencial}
                lots={contract.lots.map((lot) => {
                  const fixation = lot.fixations.find((f) => f.approvalStatus !== "RECHAZADO");
                  const blockers: string[] = [];
                  if (lot.fixations.length > 0) blockers.push("fijación");
                  if (lot.icoLotNumber) blockers.push("número ICO");
                  if (lot.pssShipments.length > 0) blockers.push("historial de PSS");
                  return {
                    id: lot.id,
                    lotNumber: lot.lotNumber,
                    type: lot.type,
                    unidades: lot.unidades,
                    containerSize: lot.containerSize,
                    port: lot.port,
                    icoLotNumber: lot.icoLotNumber,
                    pssStatus: summarizePssStatus(contract.pssRequired, [lot]),
                    fixation: fixation
                      ? {
                          id: fixation.id,
                          fixedPrice: fixation.fixedPrice,
                          fixedDate: fixation.fixedDate.toISOString().slice(0, 10),
                        }
                      : null,
                    blockers,
                  };
                })}
              />
            </CardContent>
          </Card>
        </>
      )}

      {isDiferencial && !hasLots && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Fijaciones registradas</CardTitle>
            </CardHeader>
            <CardContent>
              {fixations.length === 0 ? (
                <p className="text-sm text-neutral-400">Sin fijaciones registradas</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-neutral-500">
                    <tr>
                      <th className="pb-2 font-medium">Fecha</th>
                      <th className="pb-2 font-medium">Cantidad</th>
                      <th className="pb-2 font-medium">Precio</th>
                      <th className="pb-2 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {fixations.map((f) => (
                      <tr key={f.id} className="border-t border-neutral-100">
                        <td className="py-2 text-neutral-600">
                          {f.fixedDate.toISOString().slice(0, 10)}
                        </td>
                        <td className="py-2 text-neutral-900">{f.fixedQuantity} unidades</td>
                        <td className="py-2 text-neutral-600">{f.fixedPrice.toFixed(2)} usd cents/lb</td>
                        <td className="py-2">
                          <EditFixationForm
                            contractId={contract.id}
                            fixationId={f.id}
                            fixedPrice={f.fixedPrice}
                            fixedDate={f.fixedDate.toISOString().slice(0, 10)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Registrar fijación</CardTitle>
            </CardHeader>
            <CardContent>
              {remaining <= 1e-6 ? (
                <p className="text-sm text-neutral-400">
                  El contrato ya está completamente fijado.
                </p>
              ) : (
                <NewFixationForm
                  contractId={contract.id}
                  remaining={remaining}
                  unit="unidades"
                />
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
