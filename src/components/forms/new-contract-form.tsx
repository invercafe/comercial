"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";

export function NewContractForm({
  clients,
}: {
  clients: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [useNewClient, setUseNewClient] = useState(clients.length === 0);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    contractNumber: "",
    clientId: clients[0]?.id ?? "",
    newClientName: "",
    product: "",
    quantity: "",
    unit: "",
    price: "",
    currency: "USD",
    contractDate: "",
    notes: "",
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    let pdfUrl: string | undefined;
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

    const payload = {
      ...form,
      clientId: useNewClient ? undefined : form.clientId,
      newClientName: useNewClient ? form.newClientName : undefined,
      pdfUrl,
    };

    const res = await fetch("/api/contratos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(
        typeof data?.error === "string" ? data.error : "No se pudo crear el contrato"
      );
      return;
    }

    const contract = await res.json();
    router.push(`/contratos/${contract.id}`);
  }

  return (
    <Card className="max-w-2xl">
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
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
            <div className="flex items-center justify-between">
              <Label>Cliente</Label>
              <button
                type="button"
                className="text-xs text-blue-600 hover:underline"
                onClick={() => setUseNewClient((v) => !v)}
              >
                {useNewClient ? "Elegir cliente existente" : "+ Nuevo cliente"}
              </button>
            </div>
            {useNewClient ? (
              <Input
                placeholder="Nombre del nuevo cliente"
                required
                value={form.newClientName}
                onChange={(e) => update("newClientName", e.target.value)}
              />
            ) : (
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
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Producto</Label>
              <Input
                required
                value={form.product}
                onChange={(e) => update("product", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Unidad</Label>
              <Input
                placeholder="sacos, toneladas..."
                required
                value={form.unit}
                onChange={(e) => update("unit", e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Cantidad</Label>
              <Input
                type="number"
                step="any"
                required
                value={form.quantity}
                onChange={(e) => update("quantity", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Precio</Label>
              <Input
                type="number"
                step="any"
                required
                value={form.price}
                onChange={(e) => update("price", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Moneda</Label>
              <Input
                required
                value={form.currency}
                onChange={(e) => update("currency", e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Adjuntar PDF del contrato (opcional)</Label>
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

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end">
            <Button type="submit" disabled={loading}>
              {loading ? "Guardando..." : "Crear contrato"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
