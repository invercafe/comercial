export type Role = "ADMIN" | "VENDEDOR" | "APROBADOR";

export function canManageUsers(role: string | undefined) {
  return role === "ADMIN";
}
