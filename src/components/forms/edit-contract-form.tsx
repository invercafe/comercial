"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { EditableSelect } from "@/components/forms/editable-select";
import { calculateContractTotals, calculateContainerCount } from "@/lib/contract-calculations";

type ContractForEdit = {
  id: string;
  contractNumber: string;
  clientId: string;
  contractDate: string;
  sellerRef: string;
  buyerRef: string;
  broker: string;
  brokerRef: string;
  quantity: string;
  kgPerUnit: string;
  packingType: string;
  additionalPacking: string;
  quality: string;
  cert: string;
  certGroup: string;
  shippingMonth: string;
  shippingHalf: string;
  port: string;
  priceType: string;
  price: string;
  futurePosition: string;
  additionalLotsFx: string;
  unidadesPorContenedor: string;
  pssRequired: boolean;
  pssGrams: string;
  pdfUrl: string;
  notes: string;
};

export function EditContractForm({
  contract,
  clients,
  hasLots,
}: {
  contract: ContractForEdit;
  clients: { id: string; name: string }[];
  hasLots: boolean;
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    contractNumber: contract.contractNumber,
    clientId: contract.clientId,
    contractDate: contract.contractDate,
    sellerRef: contract.sellerRef,
    buyerRef: contract.buyerRef,
    broker: contract.broker,
    brokerRef: contract.brokerRef,
    quantity: contract.quantity,
    kgPerUnit: contract.kgPerUnit,
    packingType: contract.packingType,
    additionalPacking: contract.additionalPacking,
    quality: contract.quality,
    cert: contract.cert,
    certGroup: contract.certGroup,
    shippingMonth: contract.shippingMonth,
    shippingHalf: contract.shippingHalf,
    port: contract.port,
    priceType: contract.priceType,
    price: contract.price,
    futurePosition: contract.futurePosition,
    additionalLotsFx: contract.additionalLotsFx,
    unidadesPorContenedor: contract.unidadesPorContenedor,
    numeroLotesFisicos: "",
    pssRequired: contract.pssRequired,
    pssGrams: contract.pssGrams,
    notes: contract.notes,
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const totals = calculateContractTotals({
    quantity: Number(form.quantity) || 0,
    kgPerUnit: Number(form.kgPerUnit) || 0,
    additionalLotsFx: Number(form.additionalLotsFx) || 0,
  });

  const suggestedContainerCount = calculateContainerCount({
    quantity: Number(form.quantity) || 0,
    unidadesPorContenedor: Number(form.unidadesPorContenedor) || 0,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    let pdfUrl: string | undefined = contract.pdfUrl || undefined;
    if (file) {
      const fd = new FormData();
      fd.append("file", file);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
      if (!uploadRes.ok) {
        setLoading(false);
        setError("No se pudo subir el PDF del contrato");
        return;
      }
      const uploadData = await uploadRes.json();
      pdfUrl = uploadData.url;
    }

    const payload = { ...form, pdfUrl };

    const res = await fetch(`/api/contratos/${contract.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(
        typeof data?.error === "string" ? data.error : "No se pudo guardar el contrato"
      );
      return;
    }

    router.push(`/contratos/${contract.id}`);
    router.refresh();
  }

  return (
    <Card className="max-w-3xl">
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-6 pt-2">
          <section className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-neutral-900">Identificación</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Número de contrato (P.O.)</Label>
                <Input
                  required
                  value={form.contractNumber}
                  onChange={(e) => update("contractNumber", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Fecha de contrato</Label>
                <Input
                  type="date"
                  required
                  value={form.contractDate}
                  onChange={(e) => update("contractDate", e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Cliente</Label>
              <Select
                required
                value={form.clientId}
                onChange={(e) => update("clientId", e.target.value)}
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Seller ref</Label>
                <Input
                  value={form.sellerRef}
                  onChange={(e) => update("sellerRef", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Buyer ref</Label>
                <Input
                  value={form.buyerRef}
                  onChange={(e) => update("buyerRef", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Broker</Label>
                <EditableSelect
                  category="BROKER"
                  value={form.broker}
                  onChange={(v) => update("broker", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Broker ref</Label>
                <Input
                  value={form.brokerRef}
                  onChange={(e) => update("brokerRef", e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">Cantidad y empaque</h2>
            {hasLots && (
              <p className="text-xs text-amber-700">
                Este contrato ya tiene lotes/contenedores creados, así que la cantidad, el kg por
                unidad y las unidades por contenedor quedan fijos y no se pueden editar.
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Cantidad (unidades)</Label>
                <Input
                  type="number"
                  step="any"
                  required
                  disabled={hasLots}
                  value={form.quantity}
                  onChange={(e) => update("quantity", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Kg por unidad</Label>
                {hasLots ? (
                  <Input disabled value={form.kgPerUnit} />
                ) : (
                  <EditableSelect
                    category="KG_PER_UNIT"
                    value={form.kgPerUnit}
                    onChange={(v) => update("kgPerUnit", v)}
                    required
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Tipo de empaque</Label>
                <EditableSelect
                  category="PACKING_TYPE"
                  value={form.packingType}
                  onChange={(v) => update("packingType", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Empaque adicional</Label>
                <EditableSelect
                  category="ADDITIONAL_PACKING"
                  value={form.additionalPacking}
                  onChange={(v) => update("additionalPacking", v)}
                />
              </div>
            </div>

            {(Number(form.quantity) > 0 || Number(form.kgPerUnit) > 0) && (
              <div className="rounded-md bg-neutral-50 p-3 text-sm text-neutral-600">
                Total: {totals.totalKg.toLocaleString()} kg · equivalente a{" "}
                {totals.equiBags70kg.toFixed(1)} sacos de 70kg
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">Calidad y certificación</h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Calidad</Label>
                <EditableSelect
                  category="QUALITY"
                  value={form.quality}
                  onChange={(v) => update("quality", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Certificación</Label>
                <EditableSelect
                  category="CERT"
                  value={form.cert}
                  onChange={(v) => update("cert", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Grupo de certificación</Label>
                <EditableSelect
                  category="CERT_GROUP"
                  value={form.certGroup}
                  onChange={(v) => update("certGroup", v)}
                />
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">Logística</h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Mes de embarque</Label>
                <EditableSelect
                  category="SHIPPING_MONTH"
                  value={form.shippingMonth}
                  onChange={(v) => update("shippingMonth", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Quincena de embarque</Label>
                <EditableSelect
                  category="SHIPPING_HALF"
                  value={form.shippingHalf}
                  onChange={(v) => update("shippingHalf", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Puerto</Label>
                <EditableSelect
                  category="PORT"
                  value={form.port}
                  onChange={(v) => update("port", v)}
                />
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">Precio</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Tipo de precio</Label>
                <Select
                  value={form.priceType}
                  onChange={(e) => update("priceType", e.target.value)}
                >
                  <option value="DIFERENCIAL">Diferencial (contra NY KC)</option>
                  <option value="FIJO">Fijo</option>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Precio (usd cents/lb)</Label>
                <Input
                  type="number"
                  step="any"
                  required
                  value={form.price}
                  onChange={(e) => update("price", e.target.value)}
                />
              </div>
            </div>

            {form.priceType === "DIFERENCIAL" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label>Posición de futuro (NY KC)</Label>
                  <EditableSelect
                    category="FUTURE_POSITION"
                    value={form.futurePosition}
                    onChange={(v) => update("futurePosition", v)}
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Lotes adicionales a fijar</Label>
                  <Input
                    type="number"
                    step="any"
                    disabled={hasLots}
                    value={form.additionalLotsFx}
                    onChange={(e) => update("additionalLotsFx", e.target.value)}
                  />
                </div>
              </div>
            )}

            {form.priceType === "DIFERENCIAL" && Number(form.quantity) > 0 && (
              <div className="rounded-md bg-neutral-50 p-3 text-sm text-neutral-600">
                Equivalente a {totals.equiLots275Bags.toFixed(2)} lotes (275 sacos) · total con
                lotes adicionales: {totals.total275BagsPfLots.toFixed(2)} lotes
              </div>
            )}

            {!hasLots && (
              <div className="rounded-md border border-neutral-200 p-3">
                <p className="mb-3 text-xs text-neutral-500">
                  Opcional: si este contrato se embarca en varios contenedores y quieres ver cada
                  uno como su propio renglón (con su número ICO, y si es diferencial, su propia
                  fijación), indica las unidades por contenedor.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label>Unidades por contenedor</Label>
                    <Input
                      type="number"
                      step="any"
                      value={form.unidadesPorContenedor}
                      onChange={(e) => update("unidadesPorContenedor", e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label>Número de lotes físicos</Label>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        step="1"
                        value={form.numeroLotesFisicos}
                        onChange={(e) => update("numeroLotesFisicos", e.target.value)}
                      />
                      {suggestedContainerCount !== null && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            update(
                              "numeroLotesFisicos",
                              String(Math.round(suggestedContainerCount))
                            )
                          }
                        >
                          Usar {suggestedContainerCount.toFixed(1)}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">PSS (muestra de preembarque)</h2>
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                checked={form.pssRequired}
                onChange={(e) => update("pssRequired", e.target.checked)}
              />
              Requiere PSS
            </label>
            {form.pssRequired && (
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label>Gramos de muestra</Label>
                <Input
                  type="number"
                  step="any"
                  required
                  value={form.pssGrams}
                  onChange={(e) => update("pssGrams", e.target.value)}
                />
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <div className="flex flex-col gap-1.5">
              <Label>Adjuntar PDF del contrato (opcional)</Label>
              {contract.pdfUrl && (
                <a
                  href={contract.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-600 hover:underline"
                >
                  Ver PDF actual
                </a>
              )}
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Notas</Label>
              <Input value={form.notes} onChange={(e) => update("notes", e.target.value)} />
            </div>
          </section>

          <p className="text-xs text-amber-700">
            Guardar cambios pondrá el contrato en estado &quot;Pendiente&quot; y deberá aprobarse
            de nuevo.
          </p>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(`/contratos/${contract.id}`)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Guardando..." : "Guardar cambios"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
