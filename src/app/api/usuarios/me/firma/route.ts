import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_TYPES = ["image/png", "image/jpeg"];

export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "No se envió ningún archivo" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: "Solo se permiten imágenes PNG o JPG (idealmente PNG con fondo transparente)" },
      { status: 400 }
    );
  }

  // Se decodifica y re-codifica siempre a PNG con sharp: valida que la
  // imagen no esté dañada (sharp falla rápido en vez de colgarse, a
  // diferencia del embebido de imágenes en el PDF más adelante) y deja un
  // formato uniforme para estampar sobre los contratos.
  const rawBuffer = Buffer.from(await file.arrayBuffer());
  let pngBuffer: Buffer;
  try {
    pngBuffer = await sharp(rawBuffer).png().toBuffer();
  } catch {
    return NextResponse.json(
      { error: "La imagen está dañada o en un formato no soportado. Intenta con otra." },
      { status: 400 }
    );
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads", "firmas");
  await mkdir(uploadsDir, { recursive: true });

  const filename = `${randomUUID()}.png`;
  await writeFile(path.join(uploadsDir, filename), pngBuffer);

  const url = `/uploads/firmas/${filename}`;
  await prisma.user.update({
    where: { id: session.user.id },
    data: { signatureImageUrl: url },
  });

  return NextResponse.json({ url });
}
