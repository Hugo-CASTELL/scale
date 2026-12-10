import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { requireEnv } from "./env";

export const CODE_LENGTH = 6;
const CODE_TTL_MS = 10 * 60 * 1000;
/** Wrong guesses allowed per code. */
const MAX_ATTEMPTS = 5;
/** Minimum delay between two codes for the same email. */
export const RESEND_COOLDOWN_MS = 60 * 1000;
/** Codes per email per hour: with MAX_ATTEMPTS, caps guessing at 25 tries an hour. */
const MAX_CODES_PER_HOUR = 5;
const PRUNE_AFTER_MS = 24 * 60 * 60 * 1000;

function hashCode(email: string, code: string) {
  return createHmac("sha256", requireEnv("AUTH_SECRET")).update(`email-code:${email}:${code}`).digest("hex");
}

export type IssueResult = { ok: true; code: string } | { ok: false; reason: "cooldown" | "rate_limited"; retryAfterMs: number };

/** Creates a new code for `email` (already normalized) unless rate limits forbid it. */
export async function issueEmailCode(email: string, now = new Date()): Promise<IssueResult> {
  await prisma.emailCode.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - PRUNE_AFTER_MS) } } });

  const recent = await prisma.emailCode.findMany({
    where: { email, createdAt: { gt: new Date(now.getTime() - 60 * 60 * 1000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const latest = recent[0];
  if (latest && now.getTime() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) {
    return { ok: false, reason: "cooldown", retryAfterMs: RESEND_COOLDOWN_MS - (now.getTime() - latest.createdAt.getTime()) };
  }
  if (recent.length >= MAX_CODES_PER_HOUR) {
    const oldest = recent[recent.length - 1];
    return { ok: false, reason: "rate_limited", retryAfterMs: oldest.createdAt.getTime() + 60 * 60 * 1000 - now.getTime() };
  }

  const code = randomInt(0, 10 ** CODE_LENGTH).toString().padStart(CODE_LENGTH, "0");
  await prisma.emailCode.create({
    data: { email, codeHash: hashCode(email, code), expiresAt: new Date(now.getTime() + CODE_TTL_MS), createdAt: now },
  });
  return { ok: true, code };
}

export type CheckResult = "ok" | "invalid" | "expired" | "too_many_attempts";

/** Checks `code` against the latest code sent to `email`. Only the latest code is valid. */
export async function checkEmailCode(email: string, code: string, now = new Date()): Promise<CheckResult> {
  const latest = await prisma.emailCode.findFirst({ where: { email }, orderBy: { createdAt: "desc" } });
  if (!latest || latest.expiresAt <= now) return "expired";
  if (latest.attempts >= MAX_ATTEMPTS) return "too_many_attempts";

  const expected = Buffer.from(latest.codeHash, "hex");
  const actual = Buffer.from(hashCode(email, code), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    // Conditional increment so concurrent guesses can't exceed the limit.
    const { count } = await prisma.emailCode.updateMany({
      where: { id: latest.id, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    return count === 0 || latest.attempts + 1 >= MAX_ATTEMPTS ? "too_many_attempts" : "invalid";
  }

  // Single use: whoever deletes the row wins, a concurrent replay gets "expired".
  const { count } = await prisma.emailCode.deleteMany({ where: { id: latest.id } });
  if (count === 0) return "expired";
  await prisma.emailCode.deleteMany({ where: { email } });
  return "ok";
}
