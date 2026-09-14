import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

export default NextAuth(authConfig).auth;

// Solo los assets de marca (logo, ícono) quedan públicos sin sesión — los
// necesita la propia pantalla de login. Todo lo demás bajo /uploads (PDFs
// de contratos, imágenes de firma de los usuarios) sigue exigiendo login:
// son documentos/datos privados, no branding.
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|invercafe-cerritos-icon\\.png|invercafe-cerritos-logo\\.png).*)",
  ],
};
