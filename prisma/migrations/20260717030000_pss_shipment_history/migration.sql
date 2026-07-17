CREATE TABLE "PssShipment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lotId" TEXT NOT NULL,
    "sentDate" DATETIME NOT NULL,
    "dhlTracking" TEXT,
    "approvalStatus" TEXT,
    "approvalDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PssShipment_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "ContractLot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "PssShipment" ("id", "lotId", "sentDate", "dhlTracking", "approvalStatus", "approvalDate", "createdAt")
SELECT lower(hex(randomblob(16))), "id", "pssSentDate", "pssDhlTracking", "pssApprovalStatus", "pssApprovalDate", "pssSentDate"
FROM "ContractLot"
WHERE "pssSentDate" IS NOT NULL;

ALTER TABLE "ContractLot" DROP COLUMN "pssSentDate";
ALTER TABLE "ContractLot" DROP COLUMN "pssDhlTracking";
ALTER TABLE "ContractLot" DROP COLUMN "pssApprovalStatus";
ALTER TABLE "ContractLot" DROP COLUMN "pssApprovalDate";
