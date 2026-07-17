import Link from "next/link";
import { auth } from "@/lib/auth";
import { canApprove } from "@/lib/permissions";
import { LogoutButton } from "@/components/logout-button";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const role = session?.user?.role;
  const userCanApprove = canApprove(role);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <span className="text-sm font-semibold text-neutral-900">
              Ventas y Fijaciones
            </span>
            <nav className="flex items-center gap-4 text-sm text-neutral-600">
              <Link href="/" className="hover:text-neutral-900">
                Dashboard
              </Link>
              <Link href="/contratos" className="hover:text-neutral-900">
                Contratos
              </Link>
              {userCanApprove && (
                <Link href="/aprobaciones" className="hover:text-neutral-900">
                  Aprobaciones
                </Link>
              )}
              <Link href="/correos" className="hover:text-neutral-900">
                Correos
              </Link>
              <Link href="/pss" className="hover:text-neutral-900">
                PSS
              </Link>
              {role === "ADMIN" && (
                <Link href="/usuarios" className="hover:text-neutral-900">
                  Usuarios
                </Link>
              )}
              {role === "ADMIN" && (
                <Link href="/listas" className="hover:text-neutral-900">
                  Listas
                </Link>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm text-neutral-600">
            <span>
              {session?.user?.name} ·{" "}
              <span className="text-neutral-400">{role}</span>
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
