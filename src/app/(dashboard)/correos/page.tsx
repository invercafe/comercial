import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";

export default async function CorreosPage() {
  const emails = await prisma.emailNotification.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Correos</h1>
        <p className="text-sm text-neutral-500">
          Bandeja local de notificaciones — todavía no se envían de verdad, solo quedan
          registradas aquí.
        </p>
      </div>

      {emails.length === 0 ? (
        <p className="text-sm text-neutral-400">Aún no se ha generado ningún correo.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {emails.map((email) => (
            <Card key={email.id}>
              <CardContent className="flex flex-col gap-1 pt-4">
                <div className="flex items-center justify-between text-xs text-neutral-400">
                  <span>Para: {email.to}</span>
                  <span>{email.createdAt.toLocaleString()}</span>
                </div>
                <p className="text-sm font-medium text-neutral-900">{email.subject}</p>
                <p className="text-sm text-neutral-600">{email.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
