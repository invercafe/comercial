-- Clients stop being their own model and become a plain ListOption category
-- ("CLIENTE"), same as Broker/Calidad/Puerto. Since every current contract
-- is about to be wiped as part of the same reset, this migration clears all
-- transactional data first instead of trying to backfill Contract.client
-- from the old relation.

PRAGMA foreign_keys=OFF;

DELETE FROM "PssShipment";
DELETE FROM "Fixation";
DELETE FROM "ContractLot";
DELETE FROM "Contract";
DELETE FROM "Client";

CREATE TABLE "new_Contract" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractNumber" TEXT NOT NULL,
    "client" TEXT NOT NULL,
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
    "status" TEXT NOT NULL DEFAULT 'REGISTRADO',
    "pdfUrl" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvalStatus" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "approvedById" TEXT,
    "approvedAt" DATETIME,
    "approvalComment" TEXT,
    "unidadesPorContenedor" REAL,
    "pssRequired" BOOLEAN NOT NULL DEFAULT false,
    "pssGrams" REAL,
    CONSTRAINT "Contract_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Contract_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

DROP TABLE "Contract";
ALTER TABLE "new_Contract" RENAME TO "Contract";
CREATE UNIQUE INDEX "Contract_contractNumber_key" ON "Contract"("contractNumber");

DROP TABLE "Client";

PRAGMA foreign_keys=ON;
