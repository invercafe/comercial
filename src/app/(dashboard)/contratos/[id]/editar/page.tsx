import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { EditContractForm } from "@/components/forms/edit-contract-form";
import { isContractVoided } from "@/lib/contract-guard";

export default async function EditarContratoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const contract = await prisma.contract.findUnique({ where: { id }, include: { lots: true } });

  if (!contract) notFound();

  if (isContractVoided(contract.status)) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold text-neutral-900">
          Editar {contract.contractNumber}
        </h1>
        <p className="rounded-md border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-600">
          Este contrato está anulado y no se puede editar.{" "}
          <Link href={`/contratos/${contract.id}`} className="text-blue-600 hover:underline">
            Volver al contrato →
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-neutral-900">
        Editar {contract.contractNumber}
      </h1>
      <EditContractForm
        hasLots={contract.lots.length > 0}
        contract={{
          id: contract.id,
          contractNumber: contract.contractNumber,
          client: contract.client,
          clientFinal: contract.clientFinal ?? "",
          clientEmail: contract.clientEmail ?? "",
          contractDate: contract.contractDate.toISOString().slice(0, 10),
          buyerRef: contract.buyerRef ?? "",
          broker: contract.broker ?? "",
          brokerRef: contract.brokerRef ?? "",
          quantity: String(contract.quantity),
          kgPerUnit: String(contract.kgPerUnit),
          packingType: contract.packingType ?? "",
          additionalPacking: contract.additionalPacking ?? "",
          quality: contract.quality ?? "",
          cert: contract.cert ?? "",
          certGroup: contract.certGroup ?? "",
          shippingMonth: contract.shippingMonth ?? "",
          shippingHalf: contract.shippingHalf ?? "",
          port: contract.port ?? "",
          priceType: contract.priceType,
          price: String(contract.price),
          futurePosition: contract.futurePosition ?? "",
          additionalLotsFx: String(contract.additionalLotsFx ?? 0),
          unidadesPorContenedor:
            contract.unidadesPorContenedor !== null
              ? String(contract.unidadesPorContenedor)
              : "",
          containerSize: contract.containerSize ?? "",
          pssRequired: contract.pssRequired,
          pssGrams: contract.pssGrams !== null ? String(contract.pssGrams) : "",
          pdfUrl: contract.pdfUrl ?? "",
          notes: contract.notes ?? "",
        }}
      />
    </div>
  );
}
