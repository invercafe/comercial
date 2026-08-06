-- Drop Contract.sellerRef (recreate-table pattern, SQLite has no DROP COLUMN before 3.35)
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_Contract" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractNumber" TEXT NOT NULL,
    "client" TEXT NOT NULL,
    "contractDate" DATETIME NOT NULL,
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

INSERT INTO "new_Contract" (
    "id", "contractNumber", "client", "contractDate", "buyerRef", "broker", "brokerRef",
    "quantity", "kgPerUnit", "packingType", "additionalPacking", "quality", "cert", "certGroup",
    "shippingMonth", "shippingHalf", "port", "priceType", "price", "futurePosition",
    "additionalLotsFx", "status", "pdfUrl", "notes", "createdById", "createdAt",
    "approvalStatus", "approvedById", "approvedAt", "approvalComment",
    "unidadesPorContenedor", "pssRequired", "pssGrams"
)
SELECT
    "id", "contractNumber", "client", "contractDate", "buyerRef", "broker", "brokerRef",
    "quantity", "kgPerUnit", "packingType", "additionalPacking", "quality", "cert", "certGroup",
    "shippingMonth", "shippingHalf", "port", "priceType", "price", "futurePosition",
    "additionalLotsFx", "status", "pdfUrl", "notes", "createdById", "createdAt",
    "approvalStatus", "approvedById", "approvedAt", "approvalComment",
    "unidadesPorContenedor", "pssRequired", "pssGrams"
FROM "Contract";

DROP TABLE "Contract";
ALTER TABLE "new_Contract" RENAME TO "Contract";

CREATE UNIQUE INDEX "Contract_contractNumber_key" ON "Contract"("contractNumber");

PRAGMA foreign_keys=ON;
