import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { verifyEmailPasswordLogin } from "@/lib/auth/users";

type AuthRole = "customer" | "super_admin";
type AuthStatus = "active" | "disabled";

function isAuthRole(value: unknown): value is AuthRole {
  return value === "customer" || value === "super_admin";
}

function isAuthStatus(value: unknown): value is AuthStatus {
  return value === "active" || value === "disabled";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: {
    strategy: "jwt"
  },
  providers: [
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "");
        const password = String(credentials?.password ?? "");

        if (!email || !password) {
          return null;
        }

        const user = await verifyEmailPasswordLogin(email, password);
        if (!user) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          status: user.status
        };
      }
    })
  ],
  pages: {
    signIn: "/zh/login"
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.status = user.status;
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = isAuthRole(token.role) ? token.role : undefined;
        session.user.status = isAuthStatus(token.status) ? token.status : undefined;
      }

      return session;
    }
  }
});

// TODO: Add Google OAuth and production email verification delivery later.
