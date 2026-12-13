import { NextResponse } from "next/server";
import { z } from "zod";
import { forbidUnlessAdmin } from "@/lib/auth";
import {
  applyHeldPrices,
  getLastRun,
  getSyncSettings,
  isSyncRunning,
  runUnixPriceSync,
  saveSyncSettings,
} from "@/lib/unix-sync";

async function status() {
  const [settings, lastRun] = await Promise.all([getSyncSettings(), getLastRun()]);
  return { ...settings, running: isSyncRunning(), lastRun };
}

/** GET — settings, whether a run is in progress, the last result. */
export async function GET() {
  const forbidden = await forbidUnlessAdmin();
  if (forbidden) return forbidden;
  return NextResponse.json(await status());
}

const patchSchema = z.object({
  enabled: z.boolean().optional(),
  markupPercent: z.number().min(-50).max(100).optional(),
});

/** PATCH { enabled?, markupPercent? } */
export async function PATCH(request: Request) {
  const forbidden = await forbidUnlessAdmin();
  if (forbidden) return forbidden;
  const parsed = patchSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Наценка — число от −50 до 100" }, { status: 400 });
  await saveSyncSettings(parsed.data);
  return NextResponse.json(await status());
}

const postSchema = z.object({
  action: z.enum(["run", "applyHeld"]),
  ids: z.array(z.string().max(64)).max(500).optional(),
});

/**
 * POST { action: "run" } — start a sync now (takes a few minutes; poll GET).
 * POST { action: "applyHeld", ids? } — apply prices held back as too big a jump.
 */
export async function POST(request: Request) {
  const forbidden = await forbidUnlessAdmin();
  if (forbidden) return forbidden;
  const parsed = postSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Неверные данные" }, { status: 400 });
  if (parsed.data.action === "run") {
    void runUnixPriceSync("manual");
    return NextResponse.json(await status(), { status: 202 });
  }
  const applied = await applyHeldPrices(parsed.data.ids);
  return NextResponse.json({ ...(await status()), applied });
}
