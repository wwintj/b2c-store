import NextAuth from "next-auth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [],
  pages: {
    signIn: "/en/login"
  }
});

// TODO: Add Prisma adapter, Google provider, credentials flow, and email
// verification after the first data migrations are in place.
