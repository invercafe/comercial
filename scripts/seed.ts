import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const LIST_OPTIONS: Record<string, string[]> = {
  BROKER: ["Volcafe", "Olam", "Ecom Trading"],
  KG_PER_UNIT: ["60", "69", "70"],
  PACKING_TYPE: ["Sacos de fique", "Jute bags", "Big bag (super sacos)"],
  ADDITIONAL_PACKING: ["GrainPro / hermético", "Paletizado"],
  QUALITY: ["Excelso EP", "Extra", "UGQ"],
  CERT: ["Orgánico", "Rainforest Alliance", "Fairtrade"],
  CERT_GROUP: ["Cooperativa Central", "Asociación Regional"],
  SHIPPING_MONTH: [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
  ],
  SHIPPING_HALF: ["1", "2"],
  PORT: ["Buenaventura", "Cartagena", "Santa Marta"],
  FUTURE_POSITION: ["mar-kch", "may-kck", "jul-kcn", "sep-kcu", "dec-kcz"],
};

async function main() {
  for (const [category, values] of Object.entries(LIST_OPTIONS)) {
    for (const value of values) {
      await prisma.listOption.upsert({
        where: { category_value: { category, value } },
        update: {},
        create: { category, value },
      });
    }
  }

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

  const vendedorPassword = await bcrypt.hash("vendedor123", 10);
  await prisma.user.upsert({
    where: { email: "vendedor@empresa.com" },
    update: {},
    create: {
      name: "Vendedor Prueba",
      email: "vendedor@empresa.com",
      passwordHash: vendedorPassword,
      role: "VENDEDOR",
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

  // Contrato 1: precio diferencial, aprobado, con desglose de contenedores/lotes
  // (500 sacos en 2 contenedores de 250) y un lote ya fijado.
  const contrato1 = await prisma.contract.upsert({
    where: { contractNumber: "PO-2026-0001" },
    update: {},
    create: {
      contractNumber: "PO-2026-0001",
      clientId: cliente1.id,
      contractDate: new Date("2026-05-10"),
      sellerRef: "SR-001",
      buyerRef: "BR-001",
      broker: "Volcafe",
      brokerRef: "VC-2026-01",
      quantity: 500,
      kgPerUnit: 70,
      packingType: "Sacos de fique",
      quality: "Excelso EP",
      cert: "Rainforest Alliance",
      certGroup: "Cooperativa Central",
      shippingMonth: "Julio",
      shippingHalf: "1",
      port: "Buenaventura",
      priceType: "DIFERENCIAL",
      price: 25,
      futurePosition: "Sep",
      additionalLotsFx: 0,
      unidadesPorContenedor: 250,
      status: "PENDIENTE_FIJACION",
      approvalStatus: "APROBADO",
      approvedById: admin.id,
      approvedAt: new Date("2026-05-10"),
      createdById: admin.id,
    },
  });

  const lotesContrato1 = [];
  for (const lotNumber of [1, 2]) {
    const lot = await prisma.contractLot.upsert({
      where: { contractId_lotNumber: { contractId: contrato1.id, lotNumber } },
      update: {},
      create: { contractId: contrato1.id, lotNumber, type: "FISICO" },
    });
    lotesContrato1.push(lot);
  }

  await prisma.fixation.upsert({
    where: { id: "fijacion-demo-1" },
    update: {},
    create: {
      id: "fijacion-demo-1",
      contractId: contrato1.id,
      lotId: lotesContrato1[0].id,
      fixedQuantity: 1,
      fixedPrice: 195,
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

  // Contrato 2: precio fijo, aprobado (no requiere fijaciones), pero igual
  // con desglose de contenedores/lotes para trazabilidad física (2 de 150).
  const contrato2 = await prisma.contract.upsert({
    where: { contractNumber: "PO-2026-0002" },
    update: {},
    create: {
      contractNumber: "PO-2026-0002",
      clientId: cliente2.id,
      contractDate: new Date("2026-06-01"),
      sellerRef: "SR-002",
      buyerRef: "BR-002",
      broker: "Olam",
      quantity: 300,
      kgPerUnit: 69,
      unidadesPorContenedor: 150,
      packingType: "Jute bags",
      additionalPacking: "GrainPro / hermético",
      quality: "Extra",
      cert: "Orgánico",
      certGroup: "Asociación Regional",
      shippingMonth: "Agosto",
      shippingHalf: "2",
      port: "Cartagena",
      priceType: "FIJO",
      price: 210,
      pssRequired: true,
      pssGrams: 300,
      status: "FIJADO",
      approvalStatus: "APROBADO",
      approvedById: admin.id,
      approvedAt: new Date("2026-06-01"),
      createdById: admin.id,
    },
  });

  const lotesContrato2 = [];
  for (const lotNumber of [1, 2]) {
    const lot = await prisma.contractLot.upsert({
      where: { contractId_lotNumber: { contractId: contrato2.id, lotNumber } },
      update: {},
      create: { contractId: contrato2.id, lotNumber, type: "FISICO" },
    });
    lotesContrato2.push(lot);
  }

  // Lote 1 con muestra ya aprobada (incluye guía DHL). Lote 2: un primer envío
  // rechazado y un segundo envío ya en camino, pendiente de aprobación —
  // demuestra el reintento tras rechazo.
  await prisma.pssShipment.create({
    data: {
      lotId: lotesContrato2[0].id,
      sentDate: new Date("2026-06-05"),
      dhlTracking: "1234567890",
      approvalStatus: "APROBADO",
      approvalDate: new Date("2026-06-08"),
    },
  });
  await prisma.pssShipment.create({
    data: {
      lotId: lotesContrato2[1].id,
      sentDate: new Date("2026-06-20"),
      dhlTracking: "1234567800",
      approvalStatus: "RECHAZADO",
      approvalDate: new Date("2026-06-25"),
    },
  });
  await prisma.pssShipment.create({
    data: {
      lotId: lotesContrato2[1].id,
      sentDate: new Date("2026-07-10"),
      dhlTracking: "1234567891",
    },
  });

  // Contrato 3: pendiente de aprobación (para probar la cola de aprobaciones),
  // ya con su desglose de contenedores/lotes (250 sacos en 2 de 125).
  const contrato3 = await prisma.contract.upsert({
    where: { contractNumber: "PO-2026-0003" },
    update: {},
    create: {
      contractNumber: "PO-2026-0003",
      clientId: cliente1.id,
      contractDate: new Date("2026-07-01"),
      quantity: 250,
      kgPerUnit: 70,
      unidadesPorContenedor: 125,
      quality: "UGQ",
      priceType: "DIFERENCIAL",
      price: 20,
      futurePosition: "Dec",
      status: "REGISTRADO",
      approvalStatus: "PENDIENTE",
      createdById: admin.id,
    },
  });

  for (const lotNumber of [1, 2]) {
    await prisma.contractLot.upsert({
      where: { contractId_lotNumber: { contractId: contrato3.id, lotNumber } },
      update: {},
      create: { contractId: contrato3.id, lotNumber, type: "FISICO" },
    });
  }

  // Contrato 4: diferencial con desglose de contenedores/lotes (caso del usuario:
  // 1100 sacos en 4 contenedores de 275 + 1 lote adicional de futuro).
  const contrato4 = await prisma.contract.upsert({
    where: { contractNumber: "PO-2026-0004" },
    update: {},
    create: {
      contractNumber: "PO-2026-0004",
      clientId: cliente2.id,
      contractDate: new Date("2026-07-10"),
      sellerRef: "SR-004",
      buyerRef: "BR-004",
      broker: "Ecom Trading",
      quantity: 1100,
      kgPerUnit: 70,
      packingType: "Sacos de fique",
      quality: "Excelso EP",
      cert: "Fairtrade",
      certGroup: "Cooperativa Central",
      shippingMonth: "Septiembre",
      shippingHalf: "1",
      port: "Santa Marta",
      priceType: "DIFERENCIAL",
      price: 22,
      futurePosition: "Dec",
      additionalLotsFx: 1,
      unidadesPorContenedor: 275,
      pssRequired: true,
      pssGrams: 350,
      status: "PENDIENTE_FIJACION",
      approvalStatus: "APROBADO",
      approvedById: admin.id,
      approvedAt: new Date("2026-07-10"),
      createdById: admin.id,
    },
  });

  const lotesData = [
    { lotNumber: 1, type: "FISICO" },
    { lotNumber: 2, type: "FISICO" },
    { lotNumber: 3, type: "FISICO" },
    { lotNumber: 4, type: "FISICO" },
    { lotNumber: 5, type: "ADICIONAL" },
  ];
  const lotes = [];
  for (const lotData of lotesData) {
    const lot = await prisma.contractLot.upsert({
      where: { contractId_lotNumber: { contractId: contrato4.id, lotNumber: lotData.lotNumber } },
      update: {},
      create: { contractId: contrato4.id, ...lotData },
    });
    lotes.push(lot);
  }

  // Dos de los cinco lotes ya fijados, para ver el promedio ponderado en acción.
  await prisma.fixation.upsert({
    where: { id: "fijacion-lote-1" },
    update: {},
    create: {
      id: "fijacion-lote-1",
      contractId: contrato4.id,
      lotId: lotes[0].id,
      fixedQuantity: 1,
      fixedPrice: 190,
      fixedDate: new Date("2026-07-20"),
      approvalStatus: "APROBADO",
      approvedById: admin.id,
      approvedAt: new Date("2026-07-20"),
      createdById: admin.id,
    },
  });

  await prisma.fixation.upsert({
    where: { id: "fijacion-lote-2" },
    update: {},
    create: {
      id: "fijacion-lote-2",
      contractId: contrato4.id,
      lotId: lotes[1].id,
      fixedQuantity: 1,
      fixedPrice: 198,
      fixedDate: new Date("2026-07-22"),
      approvalStatus: "APROBADO",
      approvedById: admin.id,
      approvedAt: new Date("2026-07-22"),
      createdById: admin.id,
    },
  });

  await prisma.contract.update({
    where: { id: contrato4.id },
    data: { status: "FIJADO_PARCIAL" },
  });

  console.log("Seed completado.");
  console.log("Usuario admin: admin@empresa.com / admin1234");
  console.log("Usuario vendedor: vendedor@empresa.com / vendedor123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
