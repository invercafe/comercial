-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Forward" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fixationId" TEXT,
    "lotId" TEXT,
    "estimatedNyPrice" REAL,
    "previousForwardId" TEXT,
    "bank" TEXT NOT NULL,
    "referenceNumber" TEXT,
    "deliveryType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVO',
    "tradeDate" DATETIME NOT NULL,
    "maturityDate" DATETIME NOT NULL,
    "notionalUsd" REAL NOT NULL,
    "spotRate" REAL NOT NULL,
    "forwardPoints" REAL NOT NULL,
    "allInRate" REAL NOT NULL,
    "settlementDate" DATETIME,
    "settlementRate" REAL,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Forward_fixationId_fkey" FOREIGN KEY ("fixationId") REFERENCES "Fixation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Forward_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "ContractLot" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Forward_previousForwardId_fkey" FOREIGN KEY ("previousForwardId") REFERENCES "Forward" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Forward_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Forward" ("allInRate", "bank", "createdAt", "createdById", "deliveryType", "fixationId", "forwardPoints", "id", "maturityDate", "notes", "notionalUsd", "previousForwardId", "referenceNumber", "settlementDate", "settlementRate", "spotRate", "status", "tradeDate") SELECT "allInRate", "bank", "createdAt", "createdById", "deliveryType", "fixationId", "forwardPoints", "id", "maturityDate", "notes", "notionalUsd", "previousForwardId", "referenceNumber", "settlementDate", "settlementRate", "spotRate", "status", "tradeDate" FROM "Forward";
DROP TABLE "Forward";
ALTER TABLE "new_Forward" RENAME TO "Forward";
CREATE UNIQUE INDEX "Forward_previousForwardId_key" ON "Forward"("previousForwardId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
