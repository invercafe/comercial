import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateShipmentSchema = z.object({
  dhlTracking: z.string().min(1).optional(),
  approvalStatus: z.enum(["APROBADO", "RECHAZADO"]).optional(),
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
    include: { lot: true },
  });
  if (!shipment || shipment.lotId !== lotId || shipment.lot.contractId !== id) {
    return NextResponse.json({ error: "Envío no encontrado" }, { status: 404 });
  }
  if (shipment.approvalStatus) {
    return NextResponse.json(
      { error: "Este envío ya fue resuelto" },
      { status: 409 }
    );
  }

  const updated = await prisma.pssShipment.update({
    where: { id: shipmentId },
    data: {
      dhlTracking:
        parsed.data.dhlTracking !== undefined ? parsed.data.dhlTracking : undefined,
      approvalStatus:
        parsed.data.approvalStatus !== undefined ? parsed.data.approvalStatus : undefined,
      approvalDate: parsed.data.approvalStatus !== undefined ? new Date() : undefined,
    },
  });

  return NextResponse.json(updated);
}
