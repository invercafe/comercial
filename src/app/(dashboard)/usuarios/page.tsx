import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { NewUserDialog } from "@/components/forms/new-user-dialog";
import { UserRowActions } from "@/components/forms/user-row-actions";

export default async function UsuariosPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-900">Usuarios</h1>
        <NewUserDialog />
      </div>

      <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-4 py-2 font-medium">Nombre</th>
              <th className="px-4 py-2 font-medium">Correo</th>
              <th className="px-4 py-2 font-medium">Rol</th>
              <th className="px-4 py-2 font-medium">Estado</th>
              <th className="px-4 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t border-neutral-100">
                <td className="px-4 py-2 text-neutral-900">{user.name}</td>
                <td className="px-4 py-2 text-neutral-600">{user.email}</td>
                <td className="px-4 py-2">
                  <Badge variant="gray">{user.role}</Badge>
                </td>
                <td className="px-4 py-2">
                  {user.active ? (
                    <Badge variant="green">Activo</Badge>
                  ) : (
                    <Badge variant="red">Inactivo</Badge>
                  )}
                </td>
                <td className="px-4 py-2 text-right">
                  <UserRowActions userId={user.id} active={user.active} role={user.role} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
