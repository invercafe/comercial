import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NewFixationForm } from "@/components/forms/new-fixation-form";

const statusVariant: Record<string, "gray" | "blue" | "yellow" | "green"> = {
  REGISTRADO: "gray",
  PENDIENTE_FIJACION: "yellow",
  FIJADO_PARCIAL: "blue",
  FIJADO: "green",
  CANCELADO: "gray",
};

export default async function ContratoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const contract = await prisma.contract.findUnique({
    where: { id },
    include: { client: true, fixations: { orderBy: { fixedDate: "asc" } } },
  });

  if (!contract) notFound();

  const fixedQuantity = contract.fixations.reduce((sum, f) => sum + f.fixedQuantity, 0);
  const remaining = contract.quantity - fixedQuantity;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">
            {contract.contractNumber}
          </h1>
          <p className="text-sm text-neutral-500">{contract.client.name}</p>
        </div>
        <Badge variant={statusVariant[contract.status]}>{contract.status}</Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Producto</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">{contract.product}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Cantidad total</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.quantity} {contract.unit}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Fijado / Pendiente</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {fixedQuantity} / {remaining} {contract.unit}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Precio contrato</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.price} {contract.currency}
          </CardContent>
        </Card>
      </div>

      {contract.pdfUrl && (
        <a
          href={contract.pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-blue-600 hover:underline"
        >
          Ver PDF del contrato
        </a>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Historial de fijaciones</CardTitle>
          </CardHeader>
          <CardContent>
            {contract.fixations.length === 0 ? (
              <p className="text-sm text-neutral-400">Sin fijaciones registradas</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-neutral-500">
                  <tr>
                    <th className="pb-2 font-medium">Fecha</th>
                    <th className="pb-2 font-medium">Cantidad</th>
                    <th className="pb-2 font-medium">Precio</th>
                  </tr>
                </thead>
                <tbody>
                  {contract.fixations.map((f) => (
                    <tr key={f.id} className="border-t border-neutral-100">
                      <td className="py-2 text-neutral-600">
                        {f.fixedDate.toISOString().slice(0, 10)}
                      </td>
                      <td className="py-2 text-neutral-900">
                        {f.fixedQuantity} {contract.unit}
                      </td>
                      <td className="py-2 text-neutral-600">
                        {f.fixedPrice} {contract.currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Registrar fijación</CardTitle>
          </CardHeader>
          <CardContent>
            {remaining <= 1e-6 ? (
              <p className="text-sm text-neutral-400">
                El contrato ya está completamente fijado.
              </p>
            ) : (
              <NewFixationForm
                contractId={contract.id}
                remaining={remaining}
                unit={contract.unit}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
