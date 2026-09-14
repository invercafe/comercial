-- AlterTable
ALTER TABLE "ContractLot" ADD COLUMN "fechaCierreDocumental" DATETIME;
ALTER TABLE "ContractLot" ADD COLUMN "fechaEnvioPuerto" DATETIME;
ALTER TABLE "ContractLot" ADD COLUMN "fechaZarpe" DATETIME;
ALTER TABLE "ContractLot" ADD COLUMN "logisticsStatus" TEXT;

-- CreateTable
CREATE TABLE "LogisticsEvidence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lotId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "fileUrl" TEXT,
    "fileName" TEXT,
    "textContent" TEXT,
    "registeredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registeredById" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "LogisticsEvidence_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "ContractLot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LogisticsEvidence_registeredById_fkey" FOREIGN KEY ("registeredById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
