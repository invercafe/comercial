-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PssShipment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lotId" TEXT NOT NULL,
    "sentDate" DATETIME NOT NULL,
    "dhlTracking" TEXT,
    "approvalStatus" TEXT,
    "approvalDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "PssShipment_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "ContractLot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_PssShipment" ("approvalDate", "approvalStatus", "createdAt", "dhlTracking", "id", "lotId", "sentDate") SELECT "approvalDate", "approvalStatus", "createdAt", "dhlTracking", "id", "lotId", "sentDate" FROM "PssShipment";
DROP TABLE "PssShipment";
ALTER TABLE "new_PssShipment" RENAME TO "PssShipment";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
