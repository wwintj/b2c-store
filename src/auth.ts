import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { verifyEmailPasswordLogin } from "@/lib/auth/users";
import {
  assertLoginAllowed,
  recordLoginBlocked,
  recordLoginFailure,
  recordLoginSuccess
} from "@/lib/auth/login-rate-limit";
import { getClientIp, getUserAgent } from "@/lib/auth/request-info";
import { prisma } from "@/lib/prisma";

type AuthRole = "customer" | "super_admin";
type AuthStatus = "active" | "disabled";

function isAuthRole(value: unknown): value is AuthRole {
  return value === "customer" || value === "super_admin";
}

function isAuthStatus(value: unknown): value is AuthStatus {
  return value === "active" || value === "disabled";
}

const nextAuth = NextAuth({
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
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        const ipAddress = getClientIp(request.headers);
        const userAgent = getUserAgent(request.headers);
        const path = new URL(request.url).pathname;

        if (!email || !password) {
          if (email) {
            await recordLoginFailure({
              email,
              ipAddress,
              userAgent,
              path,
              reason: "missing_credentials"
            });
          }

          return null;
        }

        const activeLock = await assertLoginAllowed(email, ipAddress);
        if (activeLock) {
          await recordLoginBlocked({
            email,
            ipAddress,
            userAgent,
            path,
            reason:
              activeLock === "ip"
                ? "locked_ip"
                : activeLock === "email_ip"
                  ? "locked_email_ip"
                  : "locked_email"
          });

          return null;
        }

        const user = await verifyEmailPasswordLogin(email, password);
        if (!user) {
          await recordLoginFailure({
            email,
            ipAddress,
            userAgent,
            path,
            reason: "invalid_credentials"
          });

          return null;
        }

        await recordLoginSuccess({
          email,
          ipAddress,
          userAgent,
          path,
          userId: user.id,
          role: user.role
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          status: user.status,
          authVersion: user.authVersion
        };
      }
    })
  ],
  pages: {
    signIn: "/login"
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.status = user.status;
        token.authVersion = user.authVersion;
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = isAuthRole(token.role) ? token.role : undefined;
        session.user.status = isAuthStatus(token.status) ? token.status : undefined;
        session.user.authVersion = typeof token.authVersion === "number" ? token.authVersion : 0;
      }

      return session;
    }
  }
});

export const { handlers, signIn, signOut } = nextAuth;
export const getRawAuthSession = nextAuth.auth;

export async function auth() {
  const session = await nextAuth.auth();
  if (!session?.user?.id) return session;

  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, name: true, role: true, status: true, authVersion: true }
  });
  const tokenAuthVersion = session.user.authVersion ?? 0;

  if (!currentUser || currentUser.status !== "active" || currentUser.authVersion !== tokenAuthVersion) {
    return null;
  }

  return {
    ...session,
    user: {
      ...session.user,
      email: currentUser.email,
      name: currentUser.name,
      role: currentUser.role,
      status: currentUser.status,
      authVersion: currentUser.authVersion
    }
  };
}

// TODO: Add Google OAuth and production email verification delivery later.
