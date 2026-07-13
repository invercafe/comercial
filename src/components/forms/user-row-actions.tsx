"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function UserRowActions({
  userId,
  active,
}: {
  userId: string;
  active: boolean;
  role: string;
}) {
  const router = useRouter();

  async function toggleActive() {
    await fetch(`/api/usuarios/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !active }),
    });
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" onClick={toggleActive}>
      {active ? "Desactivar" : "Activar"}
    </Button>
  );
}
