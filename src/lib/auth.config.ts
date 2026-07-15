import type { NextAuthConfig } from "next-auth";
import { canApprove } from "@/lib/permissions";

export const authConfig: NextAuthConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const isLoginPage = request.nextUrl.pathname.startsWith("/login");
      const isUsersPage = request.nextUrl.pathname.startsWith("/usuarios");
      const isAprobacionesPage = request.nextUrl.pathname.startsWith("/aprobaciones");
      const isListasPage = request.nextUrl.pathname.startsWith("/listas");

      if (!isLoggedIn && !isLoginPage) return false;

      if (isLoggedIn && isLoginPage) {
        return Response.redirect(new URL("/", request.nextUrl));
      }

      if ((isUsersPage || isListasPage) && auth?.user?.role !== "ADMIN") {
        return Response.redirect(new URL("/", request.nextUrl));
      }

      if (isAprobacionesPage && !canApprove(auth?.user?.role)) {
        return Response.redirect(new URL("/", request.nextUrl));
      }

      return true;
    },
    jwt: async ({ token, user }) => {
      if (user) {
        token.role = user.role;
      }
      return token;
    },
    session: async ({ session, token }) => {
      if (session.user) {
        session.user.id = token.sub as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
};
