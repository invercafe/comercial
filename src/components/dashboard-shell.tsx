"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/utils";

const SIDEBAR_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/sourcing", label: "Sourcing" },
  { href: "/industrial", label: "Industrial" },
  { href: "/export", label: "Export" },
  { href: "/treasury", label: "Treasury" },
  { href: "/bi-dashboard", label: "BI Dashboard" },
  { href: "/correos", label: "Correos" },
  { href: "/usuarios", label: "Usuarios", adminOnly: true },
  { href: "/listas", label: "Listas", adminOnly: true },
];

const VENTAS_ROUTES = ["/contratos", "/pss"];

export function DashboardShell({
  userName,
  role,
  children,
}: {
  userName?: string | null;
  role?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [ventasOpen, setVentasOpen] = useState(false);

  const isVentasRoute = VENTAS_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const showVentasBar = ventasOpen;

  function openVentas() {
    setVentasOpen(true);
    if (!isVentasRoute) router.push("/contratos");
  }

  // Cerrar la barra de Ventas al navegar fuera de sus secciones (ej. al
  // hacer click en Dashboard u otra opción del menú izquierdo).
  useEffect(() => {
    if (!isVentasRoute) setVentasOpen(false);
  }, [isVentasRoute]);

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 shrink-0 flex-col border-r border-neutral-200 bg-white">
        <div className="border-b border-neutral-200 px-4 py-4">
          <span className="text-sm font-semibold text-neutral-900">
            Ventas y Fijaciones
          </span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-2 py-4 text-sm text-neutral-600">
          <Link
            href="/"
            onClick={() => setVentasOpen(false)}
            className={cn(
              "rounded-md px-2 py-1.5 hover:bg-neutral-100 hover:text-neutral-900",
              pathname === "/" && "bg-neutral-100 text-neutral-900"
            )}
          >
            Dashboard
          </Link>
          <button
            type="button"
            onClick={openVentas}
            className={cn(
              "rounded-md px-2 py-1.5 text-left hover:bg-neutral-100 hover:text-neutral-900",
              isVentasRoute && "bg-neutral-100 text-neutral-900"
            )}
          >
            Ventas
          </button>
          {SIDEBAR_ITEMS.slice(1)
            .filter((item) => !item.adminOnly || role === "ADMIN")
            .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setVentasOpen(false)}
                className={cn(
                  "rounded-md px-2 py-1.5 hover:bg-neutral-100 hover:text-neutral-900",
                  pathname === item.href && "bg-neutral-100 text-neutral-900"
                )}
              >
                {item.label}
              </Link>
            ))}
        </nav>

        <div className="flex flex-col gap-2 border-t border-neutral-200 px-4 py-4 text-sm text-neutral-600">
          <span>
            {userName}
            <br />
            <span className="text-neutral-400">{role}</span>
          </span>
          <LogoutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {showVentasBar && (
          <header className="flex items-center justify-end gap-4 border-b border-neutral-200 bg-white px-6 py-3 text-sm text-neutral-600">
            <Link href="/contratos" className="hover:text-neutral-900">
              Contratos
            </Link>
            <Link href="/pss" className="hover:text-neutral-900">
              PSS
            </Link>
          </header>
        )}

        <main className="min-w-0 flex-1 px-6 py-6">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
