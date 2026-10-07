import { Fragment } from "react";
import Link from "next/link";
import { Folder } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  calculateContractTotals,
  calculateFixationKg,
  activeForwards,
  displayContractStatus,
  formatDiferencial,
  summarizePssStatus,
  summarizeSiStatus,
} from "@/lib/contract-calculations";
import { getShippingMonths } from "@/lib/shipping-months";
import { shortCoffeeYear } from "@/lib/coffee-year";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { ExportCsvButton } from "@/components/forms/export-csv-button";
import { IcoLotNumberAssigner } from "@/components/forms/ico-lot-number-assigner";
import { cn } from "@/lib/utils";

const pssVariant: Record<string, "gray" | "yellow" | "green" | "red"> = {
  neutral: "gray",
  amber: "yellow",
  green: "green",
  red: "red",
};

export default async function ContratosPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;
  const clientOptions = await prisma.listOption.findMany({
    where: { category: "CLIENTE", active: true },
    orderBy: { value: "asc" },
  });
  const shippingMonths = getShippingMonths();

  const lotFilter = params.status === "FIJADOS" || params.status === "POR_FIJAR" ? params.status : undefined;
  // Un contrato anulado no tiene nada que coincida con un filtro (sus campos
  // se muestran en blanco) — al filtrar activamente se excluyen, para no
  // ensuciar el resultado con una fila que no aporta nada a lo que se busca.
  const hasActiveFilter = !!(
    params.client ||
    params.quality ||
    params.shippingMonth ||
    params.from ||
    params.to ||
    lotFilter
  );

  const contracts = await prisma.contract.findMany({
    where: {
      client: params.client || undefined,
      quality: params.quality ? { contains: params.quality } : undefined,
      shippingMonth: params.shippingMonth || undefined,
      contractDate: {
        gte: params.from ? new Date(params.from) : undefined,
        lte: params.to ? new Date(params.to) : undefined,
      },
      status: hasActiveFilter ? { not: "CANCELADO" } : undefined,
    },
    include: {
      fixations: { include: { lot: true } },
      lots: {
        include: {
          fixations: { include: { forwards: true } },
          pssShipments: { orderBy: { createdAt: "asc" } },
          shippingInstructions: { where: { active: true } },
        },
        orderBy: { lotNumber: "asc" },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  const rows = contracts.map((c) => {
    const fixedKg = c.fixations
      .filter((f) => f.approvalStatus !== "RECHAZADO")
      .reduce((sum, f) => sum + calculateFixationKg(f, c), 0);
    const { equiBags70kg } = calculateContractTotals({
      quantity: c.quantity,
      kgPerUnit: c.kgPerUnit,
      additionalLotsFx: c.additionalLotsFx,
    });
    const lots = c.lots.map((lot) => {
      const fixation = lot.fixations.find((f) => f.approvalStatus !== "RECHAZADO") ?? null;
      return {
        id: lot.id,
        lotNumber: lot.lotNumber,
        type: lot.type,
        unidades: lot.unidades,
        icoLotNumber: lot.icoLotNumber,
        icoCoffeeYear: lot.icoCoffeeYear,
        fixation,
        hasForward: fixation ? activeForwards(fixation.forwards).length > 0 : false,
        pssStatus: summarizePssStatus(c.pssRequired, [lot]),
        hasSi: lot.shippingInstructions.length > 0,
        fechaEnvioPuerto: lot.fechaEnvioPuerto ? lot.fechaEnvioPuerto.toISOString().slice(0, 10) : null,
        fechaZarpe: lot.fechaZarpe ? lot.fechaZarpe.toISOString().slice(0, 10) : null,
        fechaCierreDocumental: lot.fechaCierreDocumental
          ? lot.fechaCierreDocumental.toISOString().slice(0, 10)
          : null,
      };
    });
    return {
      id: c.id,
      contractDate: c.contractDate.toISOString().slice(0, 10),
      contractNumber: c.contractNumber,
      client: c.client,
      clientFinal: c.clientFinal ?? "",
      quality: c.quality ?? "",
      quantity: c.quantity,
      kgPerUnit: c.kgPerUnit,
      unidadesPorContenedor: c.unidadesPorContenedor,
      equiBags70kg,
      shippingMonth: c.shippingMonth ?? "",
      priceType: c.priceType,
      price: c.price,
      futurePosition: c.futurePosition ?? "",
      fixedKg,
      pssStatus: summarizePssStatus(c.pssRequired, c.lots),
      siStatus: summarizeSiStatus(c.lots),
      status: c.status,
      approvalStatus: c.approvalStatus,
      lots,
    };
  });

  const filteredRows = !lotFilter
    ? rows
    : rows.flatMap((r) => {
        if (r.lots.length > 0) {
          const matchingLots = r.lots.filter((lot) => {
            const isFixed = r.priceType !== "DIFERENCIAL" || !!lot.fixation;
            return lotFilter === "FIJADOS" ? isFixed : !isFixed;
          });
          return matchingLots.length > 0 ? [{ ...r, lots: matchingLots }] : [];
        }
        const isFixed = r.status === "FIJADO";
        const matches = lotFilter === "FIJADOS" ? isFixed : !isFixed;
        return matches ? [r] : [];
      });

  const csvRows = filteredRows.map(({ lots, pssStatus, siStatus, ...r }) => ({
    ...r,
    price: r.priceType === "DIFERENCIAL" ? formatDiferencial(r.price) : r.price.toFixed(2),
    equiBags70kg: r.equiBags70kg.toFixed(1),
    fixedKg: r.priceType === "DIFERENCIAL" ? r.fixedKg : "",
    pss: pssStatus.label,
    si: siStatus.label,
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-900">Contratos</h1>
        <div className="flex gap-2">
          <ExportCsvButton rows={csvRows} />
          <Link href="/contratos/importar-chat">
            <Button variant="outline">Importar de chat</Button>
          </Link>
          <Link href="/contratos/nuevo">
            <Button variant="primary">Nuevo contrato</Button>
          </Link>
        </div>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-lg border border-neutral-200 bg-white p-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Cliente</label>
          <Select name="client" defaultValue={params.client ?? ""} className="w-48">
            <option value="">Todos</option>
            {clientOptions.map((c) => (
              <option key={c.id} value={c.value}>
                {c.value}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Calidad</label>
          <Input name="quality" defaultValue={params.quality ?? ""} className="w-40" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Estado</label>
          <Select name="status" defaultValue={params.status ?? ""} className="w-44">
            <option value="">Todos</option>
            <option value="FIJADOS">Lotes fijados</option>
            <option value="POR_FIJAR">Lotes por fijar</option>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Mes embarque</label>
          <Select name="shippingMonth" defaultValue={params.shippingMonth ?? ""} className="w-40">
            <option value="">Todos</option>
            {shippingMonths.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Desde</label>
          <Input type="date" name="from" defaultValue={params.from ?? ""} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Hasta</label>
          <Input type="date" name="to" defaultValue={params.to ?? ""} />
        </div>
        <Button type="submit" variant="outline">
          Filtrar
        </Button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-xs">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-2 py-1.5 font-medium">Fecha</th>
              <th className="px-2 py-1.5 font-medium">Contrato</th>
              <th className="px-2 py-1.5 font-medium">Cliente</th>
              <th className="px-2 py-1.5 font-medium">Estado</th>
              <th className="px-2 py-1.5 font-medium">Precio</th>
              <th className="px-2 py-1.5 font-medium">Pos Fix</th>
              <th className="px-2 py-1.5 font-medium">Calidad</th>
              <th className="px-2 py-1.5 font-medium">Unidades × kg/u</th>
              <th className="px-2 py-1.5 font-medium">Total sacos 70kg</th>
              <th className="px-2 py-1.5 font-medium">Mes embarque</th>
              <th className="px-2 py-1.5 font-medium">Nº ICO</th>
              <th className="px-2 py-1.5 font-medium">PSS</th>
              <th className="px-2 py-1.5 font-medium">FWD</th>
              <th className="px-2 py-1.5 font-medium">SI</th>
              <th className="px-2 py-1.5 font-medium">Fecha envío a puerto</th>
              <th className="px-2 py-1.5 font-medium">Fecha zarpe</th>
              <th className="px-2 py-1.5 font-medium">Fecha cierre documental</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((r) => {
              const isVoided = r.status === "CANCELADO";
              return (
              <Fragment key={r.id}>
                <tr className="border-t border-neutral-100 hover:bg-neutral-50">
                  <td className="px-2 py-1.5 text-neutral-600">{isVoided ? "—" : r.contractDate}</td>
                  <td className="px-2 py-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Link
                        href={`/contratos/${r.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {r.contractNumber}
                      </Link>
                      {!isVoided && (
                        <Link
                          href={`/documentos?contract=${r.id}`}
                          title="Ver documentos de este contrato"
                          className="text-neutral-300 hover:text-amber-500"
                        >
                          <Folder className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Link>
                      )}
                    </span>
                  </td>
                  <td className="px-2 py-1.5 text-neutral-900">
                    {r.client}
                    {r.clientFinal && !isVoided && (
                      <span className="block text-xs font-normal text-neutral-400">
                        cliente final: {r.clientFinal}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1.5">
                    <Badge variant={displayContractStatus(r.status).variant}>
                      {displayContractStatus(r.status).label}
                    </Badge>
                  </td>
                  {isVoided ? (
                    <>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                    </>
                  ) : (
                    <>
                      <td className="px-2 py-1.5 text-neutral-600">
                        {r.priceType === "FIJO"
                          ? `${r.price.toFixed(2)} cents/lb (fijo)`
                          : `${formatDiferencial(r.price)} cents/lb (dif.)`}
                      </td>
                      <td className="px-2 py-1.5 font-mono text-xs text-neutral-500">
                        {r.priceType === "DIFERENCIAL" ? r.futurePosition || "—" : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-neutral-600">{r.quality || "—"}</td>
                      <td className="px-2 py-1.5 text-neutral-600">
                        {r.quantity} × {r.kgPerUnit} kg
                      </td>
                      <td className="px-2 py-1.5 text-neutral-600">{r.equiBags70kg.toFixed(1)}</td>
                      <td className="px-2 py-1.5 text-neutral-600">{r.shippingMonth || "—"}</td>
                      <td className="px-2 py-1.5 text-neutral-600">—</td>
                      <td className="px-2 py-1.5">
                        <Link href={`/pss#pss-contract-${r.id}`} title="Gestionar PSS de este contrato">
                          <Badge variant={pssVariant[r.pssStatus.tone]}>{r.pssStatus.label}</Badge>
                        </Link>
                      </td>
                      <td className="px-2 py-1.5"></td>
                      <td className="px-2 py-1.5">
                        <Badge variant={pssVariant[r.siStatus.tone]}>{r.siStatus.label}</Badge>
                      </td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                      <td className="px-2 py-1.5 text-neutral-400">—</td>
                    </>
                  )}
                </tr>
                {!isVoided && r.lots.map((lot) => {
                  const isAdicional = lot.type === "ADICIONAL";
                  const isDiferencial = r.priceType === "DIFERENCIAL";
                  const estadoLabel = !isDiferencial
                    ? "precio fijo"
                    : lot.fixation
                      ? `fixed @ ${lot.fixation.fixedPrice.toFixed(2)} (${lot.fixation.fixedDate.toISOString().slice(0, 10)})`
                      : "por fijar";

                  const rowTone = !isDiferencial
                    ? "green"
                    : lot.fixation
                      ? "green"
                      : isAdicional
                        ? "purple"
                        : "red";
                  const rowToneClass = {
                    green: "bg-green-50/60",
                    red: "bg-red-50/60",
                    amber: "bg-amber-50/60",
                    purple: "bg-purple-50/60",
                    neutral: "bg-neutral-50/50",
                  }[rowTone];
                  const labelToneClass = {
                    green: "text-green-700",
                    red: "text-red-700",
                    amber: "text-amber-700",
                    purple: "text-purple-700",
                    neutral: "text-neutral-500",
                  }[rowTone];

                  return (
                    <tr key={lot.id} className={cn("border-t border-neutral-50", rowToneClass)}>
                      <td className="px-2 py-1"></td>
                      <td
                        className={cn(
                          "px-2 py-1 pl-8 text-xs",
                          labelToneClass,
                          isAdicional && "italic"
                        )}
                        colSpan={2}
                      >
                        ↳ Lot #{lot.lotNumber}
                        {isAdicional ? " (Adicional)" : ""} — {estadoLabel}
                      </td>
                      <td className="px-2 py-1">
                        <Link
                          href={`/contratos/${r.id}`}
                          className={cn(
                            "text-xs hover:underline",
                            rowTone === "red"
                              ? "text-red-600"
                              : rowTone === "purple"
                                ? "text-purple-600"
                                : "text-blue-600"
                          )}
                        >
                          {!isDiferencial || lot.fixation ? "Ver →" : "Fijar →"}
                        </Link>
                      </td>
                      <td className="px-2 py-1"></td>
                      <td className="px-2 py-1 font-mono text-xs text-neutral-500">
                        {isDiferencial ? r.futurePosition || "—" : "—"}
                      </td>
                      <td className="px-2 py-1"></td>
                      <td className="px-2 py-1 text-xs text-neutral-500">
                        {isAdicional
                          ? "—"
                          : lot.unidades
                            ? `${lot.unidades} × ${r.kgPerUnit} kg`
                            : "—"}
                      </td>
                      <td className="px-2 py-1"></td>
                      <td className="px-2 py-1"></td>
                      <td className="px-2 py-1">
                        {isAdicional ? (
                          <span className="text-xs text-neutral-400">No aplica</span>
                        ) : (
                          <IcoLotNumberAssigner
                            contractId={r.id}
                            lotId={lot.id}
                            icoLotNumber={lot.icoLotNumber}
                            icoCoffeeYear={lot.icoCoffeeYear}
                            compact
                          />
                        )}
                      </td>
                      <td className="px-2 py-1">
                        {isAdicional ? (
                          <span className="text-xs text-neutral-400">—</span>
                        ) : (
                          <Link
                            href={`/pss#pss-contract-${r.id}`}
                            title="Gestionar PSS de este contrato"
                          >
                            <Badge variant={pssVariant[lot.pssStatus.tone]} className="text-[10px]">
                              {lot.pssStatus.label}
                            </Badge>
                          </Link>
                        )}
                      </td>
                      <td className="px-2 py-1">
                        {isAdicional ? (
                          <span className="text-xs text-neutral-400">—</span>
                        ) : (
                          <Badge variant={lot.hasForward ? "green" : "red"} className="text-[10px]">
                            {lot.hasForward ? "FWD" : "Sin FWD"}
                          </Badge>
                        )}
                      </td>
                      <td className="px-2 py-1">
                        {isAdicional ? (
                          <span className="text-xs text-neutral-400">—</span>
                        ) : (
                          <Badge variant={lot.hasSi ? "green" : "red"} className="text-[10px]">
                            {lot.hasSi ? "SI" : "Sin SI"}
                          </Badge>
                        )}
                      </td>
                      <td className="px-2 py-1 text-xs text-neutral-500">
                        {lot.fechaEnvioPuerto || "—"}
                      </td>
                      <td className="px-2 py-1 text-xs text-neutral-500">{lot.fechaZarpe || "—"}</td>
                      <td className="px-2 py-1 text-xs text-neutral-500">
                        {lot.fechaCierreDocumental || "—"}
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
              );
            })}
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={17} className="px-4 py-6 text-center text-neutral-400">
                  No hay contratos que coincidan con los filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
