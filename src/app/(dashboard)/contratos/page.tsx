import { Fragment } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  calculateContractTotals,
  calculateFixationKg,
  displayContractStatus,
  summarizePssStatus,
} from "@/lib/contract-calculations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { ExportCsvButton } from "@/components/forms/export-csv-button";
import { cn } from "@/lib/utils";

const pssVariant: Record<string, "gray" | "yellow" | "green" | "red"> = {
  neutral: "gray",
  amber: "yellow",
  green: "green",
  red: "red",
};

const approvalVariant: Record<string, "gray" | "yellow" | "green" | "red"> = {
  PENDIENTE: "yellow",
  APROBADO: "green",
  RECHAZADO: "red",
};

export default async function ContratosPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;
  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });
  const shippingMonths = await prisma.listOption.findMany({
    where: { category: "SHIPPING_MONTH", active: true },
    orderBy: { value: "asc" },
  });

  const statusFilter =
    params.status === "FIJADO"
      ? "FIJADO"
      : params.status === "PENDIENTE"
        ? { not: "FIJADO" }
        : undefined;

  const contracts = await prisma.contract.findMany({
    where: {
      clientId: params.clientId || undefined,
      quality: params.quality ? { contains: params.quality } : undefined,
      status: statusFilter as never,
      shippingMonth: params.shippingMonth || undefined,
      contractDate: {
        gte: params.from ? new Date(params.from) : undefined,
        lte: params.to ? new Date(params.to) : undefined,
      },
    },
    include: {
      client: true,
      fixations: { include: { lot: true } },
      lots: {
        include: {
          fixations: true,
          pssShipments: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { lotNumber: "asc" },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  const rows = contracts.map((c) => {
    const fixedKg = c.fixations
      .filter((f) => f.approvalStatus === "APROBADO")
      .reduce((sum, f) => sum + calculateFixationKg(f, c), 0);
    const { equiBags70kg } = calculateContractTotals({
      quantity: c.quantity,
      kgPerUnit: c.kgPerUnit,
      additionalLotsFx: c.additionalLotsFx,
    });
    const lots = c.lots.map((lot) => ({
      id: lot.id,
      lotNumber: lot.lotNumber,
      type: lot.type,
      icoLotNumber: lot.icoLotNumber,
      approvedFixation: lot.fixations.find((f) => f.approvalStatus === "APROBADO") ?? null,
      pendingFixation: lot.fixations.find((f) => f.approvalStatus === "PENDIENTE") ?? null,
      pssStatus: summarizePssStatus(c.pssRequired, [lot]),
    }));
    return {
      id: c.id,
      contractDate: c.contractDate.toISOString().slice(0, 10),
      contractNumber: c.contractNumber,
      client: c.client.name,
      quality: c.quality ?? "",
      quantity: c.quantity,
      kgPerUnit: c.kgPerUnit,
      unidadesPorContenedor: c.unidadesPorContenedor,
      equiBags70kg,
      shippingMonth: c.shippingMonth ?? "",
      priceType: c.priceType,
      price: c.price,
      fixedKg,
      pssStatus: summarizePssStatus(c.pssRequired, c.lots),
      status: c.status,
      approvalStatus: c.approvalStatus,
      lots,
    };
  });

  const csvRows = rows.map(({ lots, pssStatus, ...r }) => ({
    ...r,
    price: r.price.toFixed(2),
    equiBags70kg: r.equiBags70kg.toFixed(1),
    fixedKg: r.priceType === "DIFERENCIAL" ? r.fixedKg : "",
    pss: pssStatus.label,
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-900">Contratos</h1>
        <div className="flex gap-2">
          <ExportCsvButton rows={csvRows} />
          <Link href="/contratos/nuevo">
            <Button>Nuevo contrato</Button>
          </Link>
        </div>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-lg border border-neutral-200 bg-white p-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Cliente</label>
          <Select name="clientId" defaultValue={params.clientId ?? ""} className="w-48">
            <option value="">Todos</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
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
            <option value="FIJADO">Fijados</option>
            <option value="PENDIENTE">Pendientes por fijar</option>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Mes embarque</label>
          <Select name="shippingMonth" defaultValue={params.shippingMonth ?? ""} className="w-40">
            <option value="">Todos</option>
            {shippingMonths.map((m) => (
              <option key={m.id} value={m.value}>
                {m.value}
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
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-4 py-2 font-medium">Fecha</th>
              <th className="px-4 py-2 font-medium">Contrato</th>
              <th className="px-4 py-2 font-medium">Cliente</th>
              <th className="px-4 py-2 font-medium">Estado</th>
              <th className="px-4 py-2 font-medium">Precio</th>
              <th className="px-4 py-2 font-medium">Calidad</th>
              <th className="px-4 py-2 font-medium">Unidades × kg/u</th>
              <th className="px-4 py-2 font-medium">Total sacos 70kg</th>
              <th className="px-4 py-2 font-medium">Mes embarque</th>
              <th className="px-4 py-2 font-medium">Nº ICO</th>
              <th className="px-4 py-2 font-medium">PSS</th>
              <th className="px-4 py-2 font-medium">Aprobación</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.id}>
                <tr className="border-t border-neutral-100 hover:bg-neutral-50">
                  <td className="px-4 py-2 text-neutral-600">{r.contractDate}</td>
                  <td className="px-4 py-2">
                    <Link
                      href={`/contratos/${r.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {r.contractNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-neutral-900">{r.client}</td>
                  <td className="px-4 py-2">
                    <Badge variant={displayContractStatus(r.status).variant}>
                      {displayContractStatus(r.status).label}
                    </Badge>
                  </td>
                  <td className="px-4 py-2 text-neutral-600">
                    {r.price.toFixed(2)} cents/lb ({r.priceType === "FIJO" ? "fijo" : "dif."})
                  </td>
                  <td className="px-4 py-2 text-neutral-600">{r.quality || "—"}</td>
                  <td className="px-4 py-2 text-neutral-600">
                    {r.quantity} × {r.kgPerUnit} kg
                  </td>
                  <td className="px-4 py-2 text-neutral-600">{r.equiBags70kg.toFixed(1)}</td>
                  <td className="px-4 py-2 text-neutral-600">{r.shippingMonth || "—"}</td>
                  <td className="px-4 py-2 text-neutral-600">—</td>
                  <td className="px-4 py-2">
                    <Badge variant={pssVariant[r.pssStatus.tone]}>{r.pssStatus.label}</Badge>
                  </td>
                  <td className="px-4 py-2">
                    <Badge variant={approvalVariant[r.approvalStatus]}>
                      {r.approvalStatus}
                    </Badge>
                  </td>
                </tr>
                {r.lots.map((lot) => {
                  const isAdicional = lot.type === "ADICIONAL";
                  const isDiferencial = r.priceType === "DIFERENCIAL";
                  const estadoLabel = !isDiferencial
                    ? "precio fijo"
                    : lot.approvedFixation
                      ? `fixed @ ${lot.approvedFixation.fixedPrice.toFixed(2)} (${lot.approvedFixation.fixedDate.toISOString().slice(0, 10)})`
                      : lot.pendingFixation
                        ? `pendiente de aprobación a ${lot.pendingFixation.fixedPrice.toFixed(2)} (${lot.pendingFixation.fixedDate.toISOString().slice(0, 10)})`
                        : "por fijar";

                  const rowTone = !isDiferencial
                    ? "green"
                    : lot.approvedFixation
                      ? "green"
                      : lot.pendingFixation
                        ? "amber"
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
                      <td className="px-4 py-1.5"></td>
                      <td
                        className={cn(
                          "px-4 py-1.5 pl-8 text-xs",
                          labelToneClass,
                          isAdicional && "italic"
                        )}
                        colSpan={2}
                      >
                        ↳ Lot #{lot.lotNumber}
                        {isAdicional ? " (Adicional)" : ""} — {estadoLabel}
                      </td>
                      <td className="px-4 py-1.5">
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
                          {!isDiferencial || lot.approvedFixation ? "Ver →" : "Fijar →"}
                        </Link>
                      </td>
                      <td className="px-4 py-1.5"></td>
                      <td className="px-4 py-1.5"></td>
                      <td className="px-4 py-1.5 text-xs text-neutral-500">
                        {isAdicional
                          ? "—"
                          : r.unidadesPorContenedor
                            ? `${r.unidadesPorContenedor} × ${r.kgPerUnit} kg`
                            : "—"}
                      </td>
                      <td className="px-4 py-1.5"></td>
                      <td className="px-4 py-1.5"></td>
                      <td className="px-4 py-1.5 font-mono text-xs text-neutral-500">
                        {isAdicional ? "No aplica" : lot.icoLotNumber || "—"}
                      </td>
                      <td className="px-4 py-1.5">
                        {isAdicional ? (
                          <span className="text-xs text-neutral-400">—</span>
                        ) : (
                          <Badge variant={pssVariant[lot.pssStatus.tone]} className="text-[10px]">
                            {lot.pssStatus.label}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-1.5"></td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={12} className="px-4 py-6 text-center text-neutral-400">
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
