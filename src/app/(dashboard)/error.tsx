"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Sin este límite de error, cualquier excepción no capturada al renderizar
 * una página del dashboard (ej. un bundle de Turbopack momentáneamente
 * desincronizado tras guardar un archivo) no tenía dónde caer — el efecto
 * observado era que la app terminaba saltando sola a "/" en vez de mostrar
 * algo recuperable. Este límite atrapa esos errores por segmento de ruta y
 * deja reintentar sin perder de vista en qué página se estaba.
 */
export default function DashboardError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <h2 className="text-lg font-semibold text-neutral-900">Algo salió mal</h2>
      <p className="max-w-md text-sm text-neutral-500">
        Ocurrió un error inesperado cargando esta página. Puede ser algo temporal — intenta de
        nuevo.
      </p>
      <div className="flex gap-2">
        <Button type="button" onClick={() => unstable_retry()}>
          Reintentar
        </Button>
        <Link href="/">
          <Button type="button" variant="outline">
            Ir al Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
}
