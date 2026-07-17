"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Client = { id: string; name: string; contact: string; contractCount: number };

export function ClientListManager({ clients }: { clients: Client[] }) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [newContact, setNewContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function addClient() {
    if (!newName.trim()) return;
    setLoading(true);
    setError("");
    const res = await fetch("/api/clientes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim(), contact: newContact.trim() }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo crear el cliente");
      return;
    }
    setNewName("");
    setNewContact("");
    router.refresh();
  }

  async function removeClient(client: Client) {
    if (!confirm(`¿Eliminar el cliente "${client.name}"?`)) return;
    const res = await fetch(`/api/clientes/${client.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      alert(typeof data?.error === "string" ? data.error : "No se pudo eliminar");
      return;
    }
    router.refresh();
  }

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-3 md:col-span-2">
      <p className="mb-2 text-sm font-medium text-neutral-900">Clientes</p>
      <div className="mb-3 flex flex-col gap-2">
        {clients.length === 0 && (
          <p className="text-sm text-neutral-400">Sin clientes todavía.</p>
        )}
        {clients.map((client) => (
          <div
            key={client.id}
            className="flex items-center justify-between gap-2 rounded-md bg-neutral-50 px-2.5 py-1.5 text-sm"
          >
            <span className="text-neutral-700">
              {client.name}
              {client.contact && (
                <span className="text-neutral-400"> · {client.contact}</span>
              )}
            </span>
            <button
              type="button"
              disabled={client.contractCount > 0}
              title={client.contractCount > 0 ? "Tiene contratos asociados" : undefined}
              className="text-xs text-neutral-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-neutral-400"
              onClick={() => removeClient(client)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nombre del cliente"
          className="max-w-xs"
        />
        <Input
          value={newContact}
          onChange={(e) => setNewContact(e.target.value)}
          placeholder="Contacto (correo, opcional)"
          className="max-w-xs"
        />
        <Button type="button" size="sm" disabled={loading} onClick={addClient}>
          {loading ? "..." : "Agregar"}
        </Button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
