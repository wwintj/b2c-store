import type { Account, Profile } from "next-auth";
import { prisma } from "@/lib/prisma";

export type GooglePolicyUser = {
  id: string;
  email: string;
  role: string;
  status: string;
};

export type GoogleAuthPolicyInput = {
  email: string | null | undefined;
  emailVerified: boolean;
  providerAccountId: string | null | undefined;
  profileSubject: string | null | undefined;
  linkedUser: GooglePolicyUser | null;
  emailUser: (GooglePolicyUser & { googleProviderAccountIds: string[] }) | null;
};

export type GoogleAuthPolicyDecision =
  | {
      allowed: true;
      mode: "new_user" | "linked_account" | "same_email_link";
      normalizedEmail: string;
      providerAccountId: string;
    }
  | {
      allowed: false;
      reason:
        | "missing_email"
        | "unverified_email"
        | "invalid_provider_account"
        | "user_not_eligible"
        | "different_google_account";
    };

function eligibleCustomer(user: GooglePolicyUser) {
  return user.role === "customer" && user.status === "active";
}

export function evaluateGoogleAuthPolicy(
  input: GoogleAuthPolicyInput
): GoogleAuthPolicyDecision {
  const normalizedEmail = input.email?.trim().toLowerCase() ?? "";
  if (!normalizedEmail) {
    return { allowed: false, reason: "missing_email" };
  }

  if (!input.emailVerified) {
    return { allowed: false, reason: "unverified_email" };
  }

  const providerAccountId = input.providerAccountId?.trim() ?? "";
  const profileSubject = input.profileSubject?.trim() ?? "";
  if (!providerAccountId || !profileSubject || providerAccountId !== profileSubject) {
    return { allowed: false, reason: "invalid_provider_account" };
  }

  if (input.linkedUser) {
    if (!eligibleCustomer(input.linkedUser)) {
      return { allowed: false, reason: "user_not_eligible" };
    }

    return {
      allowed: true,
      mode: "linked_account",
      normalizedEmail,
      providerAccountId
    };
  }

  if (!input.emailUser) {
    return {
      allowed: true,
      mode: "new_user",
      normalizedEmail,
      providerAccountId
    };
  }

  if (!eligibleCustomer(input.emailUser)) {
    return { allowed: false, reason: "user_not_eligible" };
  }

  if (
    input.emailUser.googleProviderAccountIds.some(
      (existingAccountId) => existingAccountId !== providerAccountId
    )
  ) {
    return { allowed: false, reason: "different_google_account" };
  }

  return {
    allowed: true,
    mode: "same_email_link",
    normalizedEmail,
    providerAccountId
  };
}

function readGoogleProfile(profile: Profile | undefined) {
  const candidate = profile as
    | (Profile & { email_verified?: unknown; sub?: unknown })
    | undefined;

  return {
    email: typeof candidate?.email === "string" ? candidate.email : null,
    emailVerified: candidate?.email_verified === true,
    subject: typeof candidate?.sub === "string" ? candidate.sub : null
  };
}

export async function checkGoogleSignInPolicy(
  account: Account,
  profile: Profile | undefined
) {
  const googleProfile = readGoogleProfile(profile);
  const normalizedEmail = googleProfile.email?.trim().toLowerCase() ?? "";
  const providerAccountId = account.providerAccountId?.trim() ?? "";

  const [linkedAccount, emailUser] = await Promise.all([
    providerAccountId
      ? prisma.authAccount.findUnique({
          where: {
            provider_providerAccountId: {
              provider: "google",
              providerAccountId
            }
          },
          select: {
            user: {
              select: {
                id: true,
                email: true,
                role: true,
                status: true
              }
            }
          }
        })
      : Promise.resolve(null),
    normalizedEmail
      ? prisma.user.findUnique({
          where: { email: normalizedEmail },
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            accounts: {
              where: { provider: "google" },
              select: { providerAccountId: true }
            }
          }
        })
      : Promise.resolve(null)
  ]);

  return evaluateGoogleAuthPolicy({
    email: googleProfile.email,
    emailVerified: googleProfile.emailVerified,
    providerAccountId,
    profileSubject: googleProfile.subject,
    linkedUser: linkedAccount?.user ?? null,
    emailUser: emailUser
      ? {
          id: emailUser.id,
          email: emailUser.email,
          role: emailUser.role,
          status: emailUser.status,
          googleProviderAccountIds: emailUser.accounts.map(
            (item) => item.providerAccountId
          )
        }
      : null
  });
}
