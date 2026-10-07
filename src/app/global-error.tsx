"use client";

/**
 * Respaldo para errores no capturados por src/app/(dashboard)/error.tsx —
 * ocurren fuera del layout del dashboard (ej. en el propio root layout o en
 * /login). Debe traer sus propios <html>/<body> porque reemplaza el root
 * layout mientras está activo.
 */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="es">
      <body className="flex min-h-screen flex-col items-center justify-center gap-3 text-center">
        <h2 className="text-lg font-semibold text-neutral-900">Algo salió mal</h2>
        <p className="max-w-md text-sm text-neutral-500">
          Ocurrió un error inesperado. Intenta de nuevo.
        </p>
        <button
          type="button"
          onClick={() => unstable_retry()}
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700"
        >
          Reintentar
        </button>
      </body>
    </html>
  );
}
