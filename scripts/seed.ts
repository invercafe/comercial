import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const LIST_OPTIONS: Record<string, string[]> = {
  CLIENTE: [],
  BROKER: ["Volcafe", "Olam", "Ecom Trading"],
  KG_PER_UNIT: ["60", "69", "70"],
  PACKING_TYPE: ["Sacos de fique", "Jute bags", "Big bag (super sacos)"],
  ADDITIONAL_PACKING: ["GrainPro / hermético", "Paletizado"],
  QUALITY: ["Excelso EP", "Extra", "UGQ"],
  CERT: ["Orgánico", "Rainforest Alliance", "Fairtrade"],
  CERT_GROUP: ["Cooperativa Central", "Asociación Regional"],
  SHIPPING_HALF: ["1", "2", "full"],
  PORT: ["Buenaventura", "Cartagena", "Santa Marta"],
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
  await prisma.user.upsert({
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

  console.log("Seed completado (usuarios + listas, sin contratos de demo).");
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
