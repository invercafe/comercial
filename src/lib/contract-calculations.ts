export function calculateContractTotals(params: {
  quantity: number;
  kgPerUnit: number;
  additionalLotsFx?: number | null;
}) {
  const totalKg = params.quantity * params.kgPerUnit;
  const equiBags70kg = totalKg / 70;
  const equiLots275Bags = equiBags70kg / 275;
  const total275BagsPfLots = equiLots275Bags + (params.additionalLotsFx ?? 0);

  return { totalKg, equiBags70kg, equiLots275Bags, total275BagsPfLots };
}
