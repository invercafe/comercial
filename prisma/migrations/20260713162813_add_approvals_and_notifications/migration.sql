-- CreateTable
CREATE TABLE "EmailNotification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Contract" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractNumber" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "product" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "unit" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "contractDate" DATETIME NOT NULL,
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
INSERT INTO "new_Contract" ("clientId", "contractDate", "contractNumber", "createdAt", "createdById", "currency", "id", "notes", "pdfUrl", "price", "product", "quantity", "status", "unit") SELECT "clientId", "contractDate", "contractNumber", "createdAt", "createdById", "currency", "id", "notes", "pdfUrl", "price", "product", "quantity", "status", "unit" FROM "Contract";
DROP TABLE "Contract";
ALTER TABLE "new_Contract" RENAME TO "Contract";
CREATE UNIQUE INDEX "Contract_contractNumber_key" ON "Contract"("contractNumber");
CREATE TABLE "new_Fixation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractId" TEXT NOT NULL,
    "fixedQuantity" REAL NOT NULL,
    "fixedPrice" REAL NOT NULL,
    "fixedDate" DATETIME NOT NULL,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvalStatus" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "approvedById" TEXT,
    "approvedAt" DATETIME,
    "approvalComment" TEXT,
    CONSTRAINT "Fixation_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Fixation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Fixation_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Fixation" ("contractId", "createdAt", "createdById", "fixedDate", "fixedPrice", "fixedQuantity", "id", "notes") SELECT "contractId", "createdAt", "createdById", "fixedDate", "fixedPrice", "fixedQuantity", "id", "notes" FROM "Fixation";
DROP TABLE "Fixation";
ALTER TABLE "new_Fixation" RENAME TO "Fixation";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
