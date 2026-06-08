import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { verifyEmailPasswordLogin } from "@/lib/auth/users";
import { assertLoginAllowed, recordLoginFailure, recordLoginSuccess } from "@/lib/auth/login-rate-limit";
import { getClientIp, getUserAgent } from "@/lib/auth/request-info";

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
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        const ipAddress = getClientIp(request.headers);
        const userAgent = getUserAgent(request.headers);

        if (!email || !password) {
          if (email) {
            await recordLoginFailure({
              email,
              ipAddress,
              userAgent,
              reason: "missing_credentials"
            });
          }

          return null;
        }

        const activeLock = await assertLoginAllowed(email, ipAddress);
        if (activeLock) {
          await recordLoginFailure({
            email,
            ipAddress,
            userAgent,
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
            reason: "invalid_credentials"
          });

          return null;
        }

        await recordLoginSuccess({
          email,
          ipAddress,
          userAgent
        });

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
