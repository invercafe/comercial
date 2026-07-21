import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sortListOptionValues } from "@/lib/list-categories";

const createOptionSchema = z.object({
  category: z.string().min(1),
  value: z.string().min(1),
});

export async function GET(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") ?? undefined;

  const options = await prisma.listOption.findMany({
    where: { category, active: true },
  });

  if (!category) return NextResponse.json(options);

  const order = sortListOptionValues(
    category,
    options.map((o) => o.value)
  );
  const sorted = order
    .map((value) => options.find((o) => o.value === value))
    .filter((o): o is (typeof options)[number] => o !== undefined);

  return NextResponse.json(sorted);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createOptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { category, value } = parsed.data;

  const option = await prisma.listOption.upsert({
    where: { category_value: { category, value } },
    update: { active: true },
    create: { category, value },
  });

  return NextResponse.json(option, { status: 201 });
}
