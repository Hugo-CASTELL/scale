import "server-only";
import { prisma } from "@/lib/db";
import type { Provider } from "@/lib/generated/prisma/client";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export class AuthFlowError extends Error {
  constructor(public readonly code: "email_unverified" | "provider_error" | "invalid_state") {
    super(code);
  }
}

/** Signs in with an email that has just been proven (code typed back): finds or creates the user. */
export async function signInWithVerifiedEmail(rawEmail: string) {
  const email = normalizeEmail(rawEmail);
  const user = await prisma.user.upsert({
    where: { email },
    create: { email, lastSignInAt: new Date() },
    update: { lastSignInAt: new Date() },
    select: { id: true },
  });
  return user.id;
}

export type OAuthProfile = {
  provider: Provider;
  providerAccountId: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
  image?: string;
};

/**
 * Resolves an OAuth identity to a user:
 * 1. A known (provider, subject) signs in its user, whatever its email is today.
 * 2. Otherwise the identity is linked to the user with the same email, created if needed. This
 *    only happens when the provider says the email is verified, so nobody can claim someone
 *    else's account with an unverified address.
 */
export async function signInWithOAuth(profile: OAuthProfile) {
  const { provider, providerAccountId } = profile;
  const existing = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider, providerAccountId } },
    select: { userId: true },
  });
  if (existing) {
    await prisma.user.update({ where: { id: existing.userId }, data: { lastSignInAt: new Date() } });
    return existing.userId;
  }

  if (!profile.email || !profile.emailVerified) throw new AuthFlowError("email_unverified");
  const email = normalizeEmail(profile.email);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email },
      create: { email, name: profile.name, image: profile.image, lastSignInAt: new Date() },
      update: { lastSignInAt: new Date() },
      select: { id: true, name: true, image: true },
    });
    // Fill in profile details the user doesn't have yet, never overwrite them.
    if ((!user.name && profile.name) || (!user.image && profile.image)) {
      await tx.user.update({
        where: { id: user.id },
        data: { name: user.name ?? profile.name, image: user.image ?? profile.image },
      });
    }
    await tx.account.create({ data: { userId: user.id, provider, providerAccountId, email } });
    return user.id;
  });
}
