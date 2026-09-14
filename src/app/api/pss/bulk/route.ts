import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isContractVoided } from "@/lib/contract-guard";

const bulkSchema = z
  .object({
    lotIds: z.array(z.string().min(1)).min(1),
    sentDate: z.string().min(1).optional(),
    dhlTracking: z.string().optional(),
    approvalStatus: z.enum(["APROBADO", "RECHAZADO"]).optional(),
  })
  .refine((data) => !!data.sentDate !== !!data.approvalStatus, {
    message:
      "Registra el envío y decide la aprobación en dos acciones separadas, nunca en la misma",
  });

export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { lotIds, sentDate, dhlTracking, approvalStatus } = parsed.data;

  const lots = await prisma.contractLot.findMany({
    where: { id: { in: lotIds } },
    include: {
      contract: true,
      pssShipments: { orderBy: { createdAt: "asc" } },
    },
  });

  const applied: string[] = [];
  const skipped: { lotId: string; reason: string }[] = [];

  for (const lot of lots) {
    if (isContractVoided(lot.contract.status)) {
      skipped.push({ lotId: lot.id, reason: "El contrato está anulado" });
      continue;
    }
    if (lot.type !== "FISICO" || !lot.contract.pssRequired) {
      skipped.push({ lotId: lot.id, reason: "No requiere PSS" });
      continue;
    }

    const activeShipments = lot.pssShipments.filter((s) => s.active);
    const latest = activeShipments[activeShipments.length - 1];

    if (approvalStatus) {
      // Paso "decisión": solo actúa sobre un envío ya registrado y con guía
      // DHL cargada; nunca crea ni reemplaza el envío en la misma acción.
      if (!latest || latest.approvalStatus === "RECHAZADO") {
        skipped.push({ lotId: lot.id, reason: "Registra primero el envío" });
        continue;
      }
      if (latest.approvalStatus) {
        skipped.push({ lotId: lot.id, reason: "Ya está aprobado; revierte la decisión primero" });
        continue;
      }
      if (!latest.dhlTracking) {
        skipped.push({ lotId: lot.id, reason: "Falta cargar la guía DHL antes de decidir" });
        continue;
      }
      await prisma.pssShipment.update({
        where: { id: latest.id },
        data: { approvalStatus, approvalDate: new Date() },
      });
      applied.push(lot.id);
      continue;
    }

    // Paso "envío": registra fecha/guía sin tocar ninguna decisión.
    if (!latest || latest.approvalStatus === "RECHAZADO") {
      await prisma.pssShipment.create({
        data: {
          lotId: lot.id,
          sentDate: new Date(sentDate!),
          dhlTracking: dhlTracking || undefined,
        },
      });
      applied.push(lot.id);
    } else if (!latest.approvalStatus) {
      await prisma.pssShipment.update({
        where: { id: latest.id },
        data: {
          sentDate: new Date(sentDate!),
          dhlTracking: dhlTracking || undefined,
        },
      });
      applied.push(lot.id);
    } else {
      skipped.push({ lotId: lot.id, reason: "Ya está aprobado; revierte la decisión primero" });
    }
  }

  return NextResponse.json({ applied: applied.length, skipped });
}
