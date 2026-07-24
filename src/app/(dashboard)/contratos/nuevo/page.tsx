import { NewContractForm } from "@/components/forms/new-contract-form";

export default function NuevoContratoPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-neutral-900">Nuevo contrato</h1>
      <NewContractForm />
    </div>
  );
}
