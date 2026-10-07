"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Folder,
  Package,
  Factory,
  Ship,
  Landmark,
  BarChart3,
  Mail,
  Users,
  List,
  type LucideIcon,
} from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/utils";

const MID_ITEMS = [
  { href: "/documentos", label: "Documentos", icon: Folder },
  { href: "/sourcing", label: "Sourcing", icon: Package },
  { href: "/industrial", label: "Industrial", icon: Factory },
];

const BOTTOM_ITEMS = [
  { href: "/treasury", label: "Treasury", icon: Landmark },
  { href: "/bi-dashboard", label: "BI Dashboard", icon: BarChart3 },
  { href: "/correos", label: "Correos", icon: Mail },
  { href: "/usuarios", label: "Usuarios", icon: Users, adminOnly: true },
  { href: "/listas", label: "Listas", icon: List, adminOnly: true },
];

const SUBMENUS = {
  ventas: {
    label: "Ventas",
    icon: FileText,
    routes: ["/contratos"],
    defaultHref: "/contratos",
    links: [{ href: "/contratos", label: "Contratos" }],
  },
  export: {
    label: "Export",
    icon: Ship,
    routes: ["/pss", "/logistica"],
    defaultHref: "/pss",
    links: [
      { href: "/pss", label: "PSS" },
      { href: "/logistica", label: "Logística" },
    ],
  },
} as const;

type SubmenuKey = keyof typeof SUBMENUS;

function NavIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />;
}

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

  // El contenido de la navegación se genera una sola vez y se usa tanto en
  // el riel angosto (solo ícono) como en el panel que se despliega al pasar
  // el mouse (ícono + texto) — para no duplicar la lógica de qué está
  // activo en dos lugares distintos.
  function renderNav(expanded: boolean) {
    return (
      <nav
        className={cn(
          "flex flex-1 flex-col gap-1 py-4 text-sm text-neutral-600",
          expanded ? "px-2" : "items-center px-1"
        )}
      >
        <Link
          href="/"
          onClick={() => setOpenSubmenu(null)}
          title={expanded ? undefined : "Dashboard"}
          className={cn(
            "flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-neutral-100 hover:text-neutral-900",
            pathname === "/" && "bg-neutral-100 text-neutral-900"
          )}
        >
          <NavIcon icon={LayoutDashboard} />
          {expanded && "Dashboard"}
        </Link>
        <button
          type="button"
          onClick={() => openSubmenuByKey("ventas")}
          title={expanded ? undefined : SUBMENUS.ventas.label}
          className={cn(
            "flex items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-neutral-100 hover:text-neutral-900",
            isSubmenuRoute("ventas") && "bg-neutral-100 text-neutral-900"
          )}
        >
          <NavIcon icon={SUBMENUS.ventas.icon} />
          {expanded && SUBMENUS.ventas.label}
        </button>
        {MID_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpenSubmenu(null)}
            title={expanded ? undefined : item.label}
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-neutral-100 hover:text-neutral-900",
              (pathname === item.href || pathname.startsWith(`${item.href}/`)) &&
                "bg-neutral-100 text-neutral-900"
            )}
          >
            <NavIcon icon={item.icon} />
            {expanded && item.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => openSubmenuByKey("export")}
          title={expanded ? undefined : SUBMENUS.export.label}
          className={cn(
            "flex items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-neutral-100 hover:text-neutral-900",
            isSubmenuRoute("export") && "bg-neutral-100 text-neutral-900"
          )}
        >
          <NavIcon icon={SUBMENUS.export.icon} />
          {expanded && SUBMENUS.export.label}
        </button>
        {BOTTOM_ITEMS.filter((item) => !item.adminOnly || role === "ADMIN").map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpenSubmenu(null)}
            title={expanded ? undefined : item.label}
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-neutral-100 hover:text-neutral-900",
              pathname === item.href && "bg-neutral-100 text-neutral-900"
            )}
          >
            <NavIcon icon={item.icon} />
            {expanded && item.label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <div className="flex min-h-screen">
      <aside className="group relative z-20 flex w-14 shrink-0 flex-col border-r border-neutral-200 bg-white">
        {/* Riel angosto — siempre visible, solo íconos. Da más ancho a la
            pantalla principal por defecto. */}
        <div className="flex items-center justify-center border-b border-neutral-200 px-2 py-4">
          <Image
            src="/invercafe-cerritos-icon.png"
            alt="Invercafe Cerritos"
            width={1107}
            height={650}
            className="h-8 w-8 shrink-0 object-contain"
            priority
          />
        </div>
        {renderNav(false)}
        <div className="flex flex-col items-center gap-2 border-t border-neutral-200 px-2 py-4">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-xs font-medium text-white"
            title={`${userName ?? ""} (${role ?? ""})`}
          >
            {(userName ?? "?").slice(0, 1).toUpperCase()}
          </div>
        </div>

        {/* Panel expandido — aparece flotando encima del contenido al pasar
            el mouse, sin empujar ni encoger la pantalla principal. */}
        <div
          className={cn(
            "invisible absolute left-0 top-0 z-30 flex h-full w-56 flex-col border-r border-neutral-200",
            "bg-white opacity-0 shadow-lg transition-opacity duration-150",
            "group-hover:visible group-hover:opacity-100"
          )}
        >
          <div className="flex items-center gap-2 border-b border-neutral-200 px-4 py-4">
            <Image
              src="/invercafe-cerritos-icon.png"
              alt="Invercafe Cerritos"
              width={1107}
              height={650}
              className="h-9 w-9 shrink-0 object-contain"
            />
            <span className="font-outfit bg-gradient-to-r from-emerald-600 via-teal-600 to-amber-500 bg-clip-text text-sm font-bold leading-tight tracking-tight text-transparent">
              Invercafe Cerritos
              <br />
              Management Tool
            </span>
          </div>

          {renderNav(true)}

          <div className="flex flex-col gap-2 border-t border-neutral-200 px-4 py-4 text-sm text-neutral-600">
            <span>
              {userName}
              <br />
              <span className="text-neutral-400">{role}</span>
            </span>
            <LogoutButton />
          </div>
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
          {/* /contratos es una tabla ancha tipo archivo plano — se deja usar
              todo el ancho de pantalla en vez del límite de max-w-5xl que
              usan las demás páginas (formularios, detalle de contrato),
              donde ese límite sigue ayudando a la lectura. */}
          <div className={pathname === "/contratos" ? "mx-auto w-full" : "mx-auto max-w-5xl"}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
