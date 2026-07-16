-- CreateIndex
CREATE UNIQUE INDEX "ContractLot_contractId_lotNumber_key" ON "ContractLot"("contractId", "lotNumber");
