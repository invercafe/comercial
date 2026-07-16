-- AlterTable
ALTER TABLE "Contract" ADD COLUMN "unidadesPorContenedor" REAL;

-- CreateTable
CREATE TABLE "ContractLot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractId" TEXT NOT NULL,
    "lotNumber" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContractLot_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Fixation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractId" TEXT NOT NULL,
    "lotId" TEXT,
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
    CONSTRAINT "Fixation_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "ContractLot" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Fixation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Fixation_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Fixation" ("approvalComment", "approvalStatus", "approvedAt", "approvedById", "contractId", "createdAt", "createdById", "fixedDate", "fixedPrice", "fixedQuantity", "id", "notes") SELECT "approvalComment", "approvalStatus", "approvedAt", "approvedById", "contractId", "createdAt", "createdById", "fixedDate", "fixedPrice", "fixedQuantity", "id", "notes" FROM "Fixation";
DROP TABLE "Fixation";
ALTER TABLE "new_Fixation" RENAME TO "Fixation";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
