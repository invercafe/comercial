-- AlterTable: move PSS tracking from Contract to ContractLot
ALTER TABLE "ContractLot" ADD COLUMN "pssRequired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ContractLot" ADD COLUMN "pssGrams" REAL;
ALTER TABLE "ContractLot" ADD COLUMN "pssSentDate" DATETIME;
ALTER TABLE "ContractLot" ADD COLUMN "pssApprovalStatus" TEXT;

ALTER TABLE "Contract" DROP COLUMN "pss";
ALTER TABLE "Contract" DROP COLUMN "pssGrams";
ALTER TABLE "Contract" DROP COLUMN "pssSentDate";
ALTER TABLE "Contract" DROP COLUMN "pssApprovalStatus";
