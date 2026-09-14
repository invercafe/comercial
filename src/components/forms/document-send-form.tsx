"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function DocumentSendForm({
  contractId,
  documentId,
  suggestedEmail,
  mailerConfigured,
}: {
  contractId: string;
  documentId: string;
  suggestedEmail: string;
  mailerConfigured: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(suggestedEmail);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch(`/api/contratos/${contractId}/documentos/${documentId}/enviar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, message: message || undefined }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo enviar el correo");
      return;
    }

    setOpen(false);
    setMessage("");
    router.refresh();
  }

  if (!open) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!mailerConfigured}
        title={mailerConfigured ? undefined : "Configura SMTP en .env para activar el envío por correo"}
        onClick={() => setOpen(true)}
      >
        Enviar al cliente
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-72 flex-col gap-2 rounded-md border border-neutral-200 bg-white p-3"
    >
      <div className="flex flex-col gap-1">
        <Label>Correo destino</Label>
        <Input
          type="email"
          required
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label>Mensaje (opcional)</Label>
        <Input value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? "Enviando..." : "Enviar"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
