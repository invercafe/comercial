import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { EditContractForm } from "@/components/forms/edit-contract-form";

export default async function EditarContratoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [contract, clients] = await Promise.all([
    prisma.contract.findUnique({ where: { id }, include: { lots: true } }),
    prisma.client.findMany({ orderBy: { name: "asc" } }),
  ]);

  if (!contract) notFound();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-neutral-900">
        Editar {contract.contractNumber}
      </h1>
      <EditContractForm
        hasLots={contract.lots.length > 0}
        clients={clients.map((c) => ({ id: c.id, name: c.name }))}
        contract={{
          id: contract.id,
          contractNumber: contract.contractNumber,
          clientId: contract.clientId,
          contractDate: contract.contractDate.toISOString().slice(0, 10),
          sellerRef: contract.sellerRef ?? "",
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
          pssRequired: contract.pssRequired,
          pssGrams: contract.pssGrams !== null ? String(contract.pssGrams) : "",
          pdfUrl: contract.pdfUrl ?? "",
          notes: contract.notes ?? "",
        }}
      />
    </div>
  );
}
