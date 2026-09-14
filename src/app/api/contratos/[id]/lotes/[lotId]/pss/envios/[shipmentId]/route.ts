import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CONTRACT_VOIDED_ERROR, isContractVoided } from "@/lib/contract-guard";

const updateShipmentSchema = z.object({
  sentDate: z.string().min(1).optional(),
  dhlTracking: z.string().min(1).optional(),
  approvalStatus: z.enum(["APROBADO", "RECHAZADO"]).nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; lotId: string; shipmentId: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id, lotId, shipmentId } = await params;
  const body = await req.json();
  const parsed = updateShipmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const shipment = await prisma.pssShipment.findUnique({
    where: { id: shipmentId },
    include: { lot: { include: { contract: true } } },
  });
  if (!shipment || shipment.lotId !== lotId || shipment.lot.contractId !== id) {
    return NextResponse.json({ error: "Envío no encontrado" }, { status: 404 });
  }
  if (isContractVoided(shipment.lot.contract.status)) {
    return NextResponse.json({ error: CONTRACT_VOIDED_ERROR }, { status: 400 });
  }
  if (!shipment.active) {
    return NextResponse.json(
      { error: "Esta gestión fue anulada; queda en el historial, no se puede editar" },
      { status: 400 }
    );
  }

  // Un envío rechazado queda cerrado: no se puede reversar ni volver a
  // decidir sobre la misma muestra física. Para intentar de nuevo hay que
  // registrar un envío nuevo (una muestra de reemplazo real).
  if (shipment.approvalStatus === "RECHAZADO" && parsed.data.approvalStatus !== undefined) {
    return NextResponse.json(
      {
        error:
          "Esta muestra ya fue rechazada. Registra un nuevo envío antes de volver a decidir.",
      },
      { status: 400 }
    );
  }

  // Orden obligatorio: primero se digita el número de guía DHL, y solo
  // después se puede elegir una decisión (Aprobado/Rechazado).
  if (
    parsed.data.approvalStatus !== undefined &&
    parsed.data.approvalStatus !== null &&
    !(parsed.data.dhlTracking ?? shipment.dhlTracking)
  ) {
    return NextResponse.json(
      { error: "Carga el número de guía DHL antes de decidir la aprobación" },
      { status: 400 }
    );
  }

  // El resto del registro (fecha, guía DHL, y deshacer una aprobación) se
  // puede corregir en cualquier momento.
  const updated = await prisma.pssShipment.update({
    where: { id: shipmentId },
    data: {
      sentDate: parsed.data.sentDate !== undefined ? new Date(parsed.data.sentDate) : undefined,
      dhlTracking:
        parsed.data.dhlTracking !== undefined ? parsed.data.dhlTracking : undefined,
      approvalStatus:
        parsed.data.approvalStatus !== undefined ? parsed.data.approvalStatus : undefined,
      approvalDate:
        parsed.data.approvalStatus !== undefined
          ? parsed.data.approvalStatus !== null
            ? new Date()
            : null
          : undefined,
    },
  });

  return NextResponse.json(updated);
}
