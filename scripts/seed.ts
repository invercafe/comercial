import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminPassword = await bcrypt.hash("admin1234", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@empresa.com" },
    update: {},
    create: {
      name: "Administrador",
      email: "admin@empresa.com",
      passwordHash: adminPassword,
      role: "ADMIN",
    },
  });

  const cliente1 = await prisma.client.upsert({
    where: { id: "cliente-demo-1" },
    update: {},
    create: {
      id: "cliente-demo-1",
      name: "Comercializadora del Valle S.A.",
      contact: "compras@comercializadoravalle.com",
    },
  });

  const cliente2 = await prisma.client.upsert({
    where: { id: "cliente-demo-2" },
    update: {},
    create: {
      id: "cliente-demo-2",
      name: "Exportadora Andina Ltda.",
      contact: "ventas@exportadoraandina.com",
    },
  });

  const contrato1 = await prisma.contract.upsert({
    where: { contractNumber: "PO-2026-0001" },
    update: {},
    create: {
      contractNumber: "PO-2026-0001",
      clientId: cliente1.id,
      product: "Café pergamino",
      quantity: 500,
      unit: "sacos 70kg",
      price: 850,
      currency: "USD",
      contractDate: new Date("2026-05-10"),
      status: "PENDIENTE_FIJACION",
      approvalStatus: "APROBADO",
      approvedById: admin.id,
      approvedAt: new Date("2026-05-10"),
      createdById: admin.id,
    },
  });

  await prisma.contract.upsert({
    where: { contractNumber: "PO-2026-0002" },
    update: {},
    create: {
      contractNumber: "PO-2026-0002",
      clientId: cliente2.id,
      product: "Cacao en grano",
      quantity: 200,
      unit: "toneladas",
      price: 6200,
      currency: "USD",
      contractDate: new Date("2026-06-01"),
      status: "REGISTRADO",
      approvalStatus: "APROBADO",
      approvedById: admin.id,
      approvedAt: new Date("2026-06-01"),
      createdById: admin.id,
    },
  });

  await prisma.fixation.upsert({
    where: { id: "fijacion-demo-1" },
    update: {},
    create: {
      id: "fijacion-demo-1",
      contractId: contrato1.id,
      fixedQuantity: 200,
      fixedPrice: 860,
      fixedDate: new Date("2026-06-15"),
      approvalStatus: "APROBADO",
      approvedById: admin.id,
      approvedAt: new Date("2026-06-15"),
      createdById: admin.id,
    },
  });

  await prisma.contract.update({
    where: { id: contrato1.id },
    data: { status: "FIJADO_PARCIAL" },
  });

  console.log("Seed completado.");
  console.log("Usuario admin: admin@empresa.com / admin1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
