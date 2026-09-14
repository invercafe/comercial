import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyInternalTeam } from "@/lib/notifications";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  const { id } = await params;
  const contract = await prisma.contract.findUnique({
    where: { id },
    include: {
      fixations: true,
      lots: { include: { forwards: true, pssShipments: true } },
    },
  });
  if (!contract) {
    return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
  }

  // Anular solo procede si nada quedaría huérfano de un evento real ya
  // ejecutado: una fijación (precio ya fijado contra NY) o un forward
  // (cobertura ya contratada con un banco). PSS, en cambio, no bloquea —
  // sus gestiones simplemente quedan archivadas (active = false), igual
  // que el "Anular gestión" de PSS.
  if (contract.fixations.length > 0) {
    return NextResponse.json(
      { error: "No se puede anular: el contrato ya tiene fijaciones registradas." },
      { status: 400 }
    );
  }
  if (contract.lots.some((l) => l.forwards.length > 0)) {
    return NextResponse.json(
      { error: "No se puede anular: el contrato ya tiene forwards registrados." },
      { status: 400 }
    );
  }

  const lotIds = contract.lots.map((l) => l.id);

  await prisma.$transaction([
    prisma.contract.update({ where: { id }, data: { status: "CANCELADO" } }),
    // Libera los números ICO para que puedan reasignarse a otros lotes.
    prisma.contractLot.updateMany({
      where: { id: { in: lotIds } },
      data: { icoLotNumber: null, icoCoffeeYear: null },
    }),
    // Las gestiones de PSS quedan archivadas — no afectan ningún proceso,
    // pero el rastro queda disponible como historial.
    prisma.pssShipment.updateMany({
      where: { lotId: { in: lotIds }, active: true },
      data: { active: false },
    }),
  ]);

  await notifyInternalTeam(
    `Contrato anulado: ${contract.contractNumber}`,
    `${user?.name ?? "Un usuario"} anuló el contrato ${contract.contractNumber} (${contract.client}). Los números ICO quedaron liberados y las gestiones de PSS, archivadas.`
  );

  return NextResponse.json({ ok: true });
}
