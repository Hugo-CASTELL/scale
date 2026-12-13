import { timingSafeEqual } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connection, NextResponse, type NextRequest } from "next/server";
import { syncAll, SyncBusyError, SyncPausedError } from "@/lib/foods/sync/runner";

/** Long enough for a day's delta (a few thousand products); a longer backlog resumes next call. */
export const maxDuration = 300;
const BUDGET_MS = 240_000;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * The daily food catalogue synchronization (`pnpm foods:sync`), for schedulers that call a URL
 * (Vercel Cron, a cron job with curl, an uptime monitor): `Authorization: Bearer $CRON_SECRET`.
 * Without CRON_SECRET the route doesn't exist. Work beyond the time budget is left for the next
 * call, which resumes it. The first full import is too long for a request: run `pnpm foods:import`.
 */
export async function GET(request: NextRequest) {
  // Always at request time: never prerendered (the secret is read at runtime, and the build must not sync).
  await connection();
  if (!authorized(request)) return new NextResponse(null, { status: 404 });
  const lines: string[] = [];
  const log = (message: string) => {
    lines.push(message);
    console.log(`[foods:sync] ${message}`);
  };
  try {
    const { taxonomy, deltas } = await syncAll({ log, deadline: Date.now() + BUDGET_MS, dataDir: process.env.OFF_DATA_DIR ?? join(tmpdir(), "scale-off") });
    return NextResponse.json({ status: "done", taxonomy: taxonomy !== null, deltas: deltas.length, log: lines });
  } catch (error) {
    if (error instanceof SyncPausedError) return NextResponse.json({ status: "paused", log: lines }, { status: 202 });
    if (error instanceof SyncBusyError) return NextResponse.json({ status: "busy", error: error.message }, { status: 409 });
    console.error("[foods:sync]", error);
    return NextResponse.json({ status: "failed", error: error instanceof Error ? error.message : String(error), log: lines }, { status: 500 });
  }
}
