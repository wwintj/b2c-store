import { type DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role?: "customer" | "super_admin";
      status?: "active" | "disabled";
      authVersion?: number;
    } & DefaultSession["user"];
  }

  interface User {
    role?: "customer" | "super_admin";
    status?: "active" | "disabled";
    authVersion?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: "customer" | "super_admin";
    status?: "active" | "disabled";
    authVersion?: number;
  }
}
