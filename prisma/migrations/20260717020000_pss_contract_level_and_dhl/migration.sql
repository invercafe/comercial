ALTER TABLE "Contract" ADD COLUMN "pssRequired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Contract" ADD COLUMN "pssGrams" REAL;

ALTER TABLE "ContractLot" ADD COLUMN "pssDhlTracking" TEXT;
ALTER TABLE "ContractLot" ADD COLUMN "pssApprovalDate" DATETIME;
ALTER TABLE "ContractLot" DROP COLUMN "pssRequired";
ALTER TABLE "ContractLot" DROP COLUMN "pssGrams";
