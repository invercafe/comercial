"use client";

import { Button } from "@/components/ui/button";

type Row = Record<string, string | number>;

export function ExportCsvButton({ rows }: { rows: Row[] }) {
  function handleExport() {
    if (rows.length === 0) return;

    const headers = Object.keys(rows[0]).filter((k) => k !== "id");
    const csvLines = [
      headers.join(","),
      ...rows.map((row) =>
        headers
          .map((h) => {
            const value = String(row[h] ?? "");
            return value.includes(",") ? `"${value}"` : value;
          })
          .join(",")
      ),
    ];

    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contratos_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Button variant="outline" onClick={handleExport}>
      Exportar CSV
    </Button>
  );
}
