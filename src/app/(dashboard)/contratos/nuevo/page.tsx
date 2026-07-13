import { prisma } from "@/lib/prisma";
import { NewContractForm } from "@/components/forms/new-contract-form";

export default async function NuevoContratoPage() {
  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-neutral-900">Nuevo contrato</h1>
      <NewContractForm clients={clients.map((c) => ({ id: c.id, name: c.name }))} />
    </div>
  );
}
