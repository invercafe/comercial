import { NewContractForm } from "@/components/forms/new-contract-form";
import { generateContractNumber } from "@/lib/contracts";

export default async function NuevoContratoPage() {
  const contractNumberPreview = await generateContractNumber();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-neutral-900">
        Nuevo contrato{" "}
        <span className="font-mono text-neutral-500">— {contractNumberPreview}</span>
      </h1>
      <NewContractForm />
    </div>
  );
}
