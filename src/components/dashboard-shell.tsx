"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/utils";

const MID_ITEMS = [
  { href: "/sourcing", label: "Sourcing" },
  { href: "/industrial", label: "Industrial" },
];

const BOTTOM_ITEMS = [
  { href: "/treasury", label: "Treasury" },
  { href: "/bi-dashboard", label: "BI Dashboard" },
  { href: "/correos", label: "Correos" },
  { href: "/usuarios", label: "Usuarios", adminOnly: true },
  { href: "/listas", label: "Listas", adminOnly: true },
];

const SUBMENUS = {
  ventas: {
    label: "Ventas",
    routes: ["/contratos"],
    defaultHref: "/contratos",
    links: [{ href: "/contratos", label: "Contratos" }],
  },
  export: {
    label: "Export",
    routes: ["/pss"],
    defaultHref: "/pss",
    links: [{ href: "/pss", label: "PSS" }],
  },
} as const;

type SubmenuKey = keyof typeof SUBMENUS;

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
  const [openSubmenu, setOpenSubmenu] = useState<SubmenuKey | null>(null);

  const isSubmenuRoute = (key: SubmenuKey) =>
    SUBMENUS[key].routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  function openSubmenuByKey(key: SubmenuKey) {
    setOpenSubmenu(key);
    if (!isSubmenuRoute(key)) router.push(SUBMENUS[key].defaultHref);
  }

  // Cerrar la barra abierta al navegar fuera de sus secciones (ej. al
  // hacer click en Dashboard u otra opción del menú izquierdo).
  useEffect(() => {
    setOpenSubmenu((current) => (current && !isSubmenuRoute(current) ? null : current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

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
            onClick={() => setOpenSubmenu(null)}
            className={cn(
              "rounded-md px-2 py-1.5 hover:bg-neutral-100 hover:text-neutral-900",
              pathname === "/" && "bg-neutral-100 text-neutral-900"
            )}
          >
            Dashboard
          </Link>
          <button
            type="button"
            onClick={() => openSubmenuByKey("ventas")}
            className={cn(
              "rounded-md px-2 py-1.5 text-left hover:bg-neutral-100 hover:text-neutral-900",
              isSubmenuRoute("ventas") && "bg-neutral-100 text-neutral-900"
            )}
          >
            {SUBMENUS.ventas.label}
          </button>
          {MID_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpenSubmenu(null)}
              className={cn(
                "rounded-md px-2 py-1.5 hover:bg-neutral-100 hover:text-neutral-900",
                pathname === item.href && "bg-neutral-100 text-neutral-900"
              )}
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => openSubmenuByKey("export")}
            className={cn(
              "rounded-md px-2 py-1.5 text-left hover:bg-neutral-100 hover:text-neutral-900",
              isSubmenuRoute("export") && "bg-neutral-100 text-neutral-900"
            )}
          >
            {SUBMENUS.export.label}
          </button>
          {BOTTOM_ITEMS.filter((item) => !item.adminOnly || role === "ADMIN").map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpenSubmenu(null)}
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
        {openSubmenu && (
          <header className="flex items-center justify-end gap-4 border-b border-neutral-200 bg-white px-6 py-3 text-sm text-neutral-600">
            {SUBMENUS[openSubmenu].links.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-neutral-900">
                {link.label}
              </Link>
            ))}
          </header>
        )}

        <main className="min-w-0 flex-1 px-6 py-6">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
