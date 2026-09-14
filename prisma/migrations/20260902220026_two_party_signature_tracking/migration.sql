-- AlterTable
ALTER TABLE "Contract" ADD COLUMN "clientSignedAt" DATETIME;
ALTER TABLE "Contract" ADD COLUMN "ourSignedAt" DATETIME;
ALTER TABLE "Contract" ADD COLUMN "sentToClientAt" DATETIME;
