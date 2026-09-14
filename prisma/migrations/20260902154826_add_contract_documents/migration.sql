-- CreateTable
CREATE TABLE "ContractDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractId" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "notes" TEXT,
    "uploadedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentToClientAt" DATETIME,
    "sentToEmail" TEXT,
    "sentById" TEXT,
    CONSTRAINT "ContractDocument_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ContractDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ContractDocument_sentById_fkey" FOREIGN KEY ("sentById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Contract" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractNumber" TEXT NOT NULL,
    "client" TEXT NOT NULL,
    "clientFinal" TEXT,
    "contractDate" DATETIME NOT NULL,
    "buyerRef" TEXT,
    "clientEmail" TEXT,
    "broker" TEXT,
    "brokerRef" TEXT,
    "quantity" REAL NOT NULL,
    "kgPerUnit" REAL NOT NULL,
    "packingType" TEXT,
    "additionalPacking" TEXT,
    "quality" TEXT,
    "cert" TEXT,
    "certGroup" TEXT,
    "shippingMonth" TEXT,
    "shippingHalf" TEXT,
    "port" TEXT,
    "priceType" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "futurePosition" TEXT,
    "additionalLotsFx" REAL DEFAULT 0,
    "unidadesPorContenedor" REAL,
    "containerSize" TEXT,
    "pssRequired" BOOLEAN NOT NULL DEFAULT false,
    "pssGrams" REAL,
    "status" TEXT NOT NULL DEFAULT 'REGISTRADO',
    "pdfUrl" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvalStatus" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "approvedById" TEXT,
    "approvedAt" DATETIME,
    "approvalComment" TEXT,
    "signatureStatus" TEXT NOT NULL DEFAULT 'PENDIENTE',
    CONSTRAINT "Contract_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Contract_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Contract" ("additionalLotsFx", "additionalPacking", "approvalComment", "approvalStatus", "approvedAt", "approvedById", "broker", "brokerRef", "buyerRef", "cert", "certGroup", "client", "clientFinal", "containerSize", "contractDate", "contractNumber", "createdAt", "createdById", "futurePosition", "id", "kgPerUnit", "notes", "packingType", "pdfUrl", "port", "price", "priceType", "pssGrams", "pssRequired", "quality", "quantity", "shippingHalf", "shippingMonth", "status", "unidadesPorContenedor") SELECT "additionalLotsFx", "additionalPacking", "approvalComment", "approvalStatus", "approvedAt", "approvedById", "broker", "brokerRef", "buyerRef", "cert", "certGroup", "client", "clientFinal", "containerSize", "contractDate", "contractNumber", "createdAt", "createdById", "futurePosition", "id", "kgPerUnit", "notes", "packingType", "pdfUrl", "port", "price", "priceType", "pssGrams", "pssRequired", "quality", "quantity", "shippingHalf", "shippingMonth", "status", "unidadesPorContenedor" FROM "Contract";
DROP TABLE "Contract";
ALTER TABLE "new_Contract" RENAME TO "Contract";
CREATE UNIQUE INDEX "Contract_contractNumber_key" ON "Contract"("contractNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
