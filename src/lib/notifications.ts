import { prisma } from "@/lib/prisma";

export async function queueEmail({
  to,
  subject,
  body,
}: {
  to: string;
  subject: string;
  body: string;
}) {
  if (!to) return;
  await prisma.emailNotification.create({ data: { to, subject, body } });
}

export async function notifyInternalTeam(subject: string, body: string) {
  const team = await prisma.user.findMany({
    where: { role: { in: ["ADMIN", "APROBADOR"] }, active: true },
    select: { email: true },
  });

  for (const member of team) {
    await queueEmail({ to: member.email, subject, body });
  }
}

export async function notifyClient(contact: string | null, subject: string, body: string) {
  if (!contact) return;
  await queueEmail({ to: contact, subject, body });
}
