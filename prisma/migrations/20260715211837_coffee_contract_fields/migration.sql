/*
  Warnings:

  - You are about to drop the column `currency` on the `Contract` table. All the data in the column will be lost.
  - You are about to drop the column `product` on the `Contract` table. All the data in the column will be lost.
  - You are about to drop the column `unit` on the `Contract` table. All the data in the column will be lost.
  - Added the required column `kgPerUnit` to the `Contract` table without a default value. This is not possible if the table is not empty.
  - Added the required column `priceType` to the `Contract` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "ListOption" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "category" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Contract" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractNumber" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "contractDate" DATETIME NOT NULL,
    "sellerRef" TEXT,
    "buyerRef" TEXT,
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
    "pss" BOOLEAN NOT NULL DEFAULT false,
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
    CONSTRAINT "Contract_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Contract_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Contract_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Contract" ("approvalComment", "approvalStatus", "approvedAt", "approvedById", "clientId", "contractDate", "contractNumber", "createdAt", "createdById", "id", "notes", "pdfUrl", "price", "quantity", "status") SELECT "approvalComment", "approvalStatus", "approvedAt", "approvedById", "clientId", "contractDate", "contractNumber", "createdAt", "createdById", "id", "notes", "pdfUrl", "price", "quantity", "status" FROM "Contract";
DROP TABLE "Contract";
ALTER TABLE "new_Contract" RENAME TO "Contract";
CREATE UNIQUE INDEX "Contract_contractNumber_key" ON "Contract"("contractNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "ListOption_category_value_key" ON "ListOption"("category", "value");
