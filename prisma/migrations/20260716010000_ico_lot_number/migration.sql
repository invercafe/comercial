-- AlterTable
ALTER TABLE "ContractLot" ADD COLUMN "icoLotNumber" TEXT;
ALTER TABLE "ContractLot" ADD COLUMN "icoCoffeeYear" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ContractLot_icoCoffeeYear_icoLotNumber_key" ON "ContractLot"("icoCoffeeYear", "icoLotNumber");
