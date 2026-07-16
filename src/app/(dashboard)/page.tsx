import { prisma } from "@/lib/prisma";
import { calculateContractTotals, calculateFixationKg } from "@/lib/contract-calculations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FixationTimelineChart } from "@/components/charts/fixation-timeline-chart";
import { RankingBarChart } from "@/components/charts/ranking-bar-chart";

export default async function DashboardPage() {
  const contracts = await prisma.contract.findMany({
    where: { status: { not: "CANCELADO" }, approvalStatus: { not: "RECHAZADO" } },
    include: { client: true, fixations: { include: { lot: true } } },
  });

  const totalContratos = contracts.length;
  const volumenTotal = contracts.reduce(
    (sum, c) => sum + calculateContractTotals(c).totalKg,
    0
  );
  const volumenFijado = contracts.reduce(
    (sum, c) =>
      sum +
      c.fixations
        .filter((f) => f.approvalStatus === "APROBADO")
        .reduce((s, f) => s + calculateFixationKg(f, c), 0),
    0
  );
  const porcentajeFijado = volumenTotal > 0 ? (volumenFijado / volumenTotal) * 100 : 0;

  const porCliente = new Map<string, number>();
  const porCalidad = new Map<string, number>();
  for (const c of contracts) {
    const { totalKg } = calculateContractTotals(c);
    porCliente.set(c.client.name, (porCliente.get(c.client.name) ?? 0) + totalKg);
    const quality = c.quality || "Sin calidad";
    porCalidad.set(quality, (porCalidad.get(quality) ?? 0) + totalKg);
  }

  const rankingClientes = [...porCliente.entries()]
    .map(([name, volumen]) => ({ name, volumen }))
    .sort((a, b) => b.volumen - a.volumen)
    .slice(0, 8);

  const rankingCalidad = [...porCalidad.entries()]
    .map(([name, volumen]) => ({ name, volumen }))
    .sort((a, b) => b.volumen - a.volumen)
    .slice(0, 8);

  const porMes = new Map<string, number>();
  for (const c of contracts) {
    for (const f of c.fixations) {
      if (f.approvalStatus !== "APROBADO") continue;
      const month = f.fixedDate.toISOString().slice(0, 7);
      porMes.set(month, (porMes.get(month) ?? 0) + calculateFixationKg(f, c));
    }
  }
  const timeline = [...porMes.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, cantidad]) => ({ month, cantidad }));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-neutral-900">Dashboard</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Contratos activos</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-neutral-900">
            {totalContratos}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Volumen total vendido (kg)</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-neutral-900">
            {volumenTotal.toLocaleString()}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>% Fijado vs. pendiente</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-neutral-900">
            {porcentajeFijado.toFixed(1)}%
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Evolución de fijaciones en el tiempo (kg)</CardTitle>
        </CardHeader>
        <CardContent>
          {timeline.length === 0 ? (
            <p className="text-sm text-neutral-400">Aún no hay fijaciones registradas.</p>
          ) : (
            <FixationTimelineChart data={timeline} />
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Ranking por cliente (kg)</CardTitle>
          </CardHeader>
          <CardContent>
            {rankingClientes.length === 0 ? (
              <p className="text-sm text-neutral-400">Sin datos.</p>
            ) : (
              <RankingBarChart data={rankingClientes} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Ranking por calidad (kg)</CardTitle>
          </CardHeader>
          <CardContent>
            {rankingCalidad.length === 0 ? (
              <p className="text-sm text-neutral-400">Sin datos.</p>
            ) : (
              <RankingBarChart data={rankingCalidad} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
