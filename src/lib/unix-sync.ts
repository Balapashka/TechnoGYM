import "server-only";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import { notifyManager } from "@/lib/notify";
import {
  DEFAULT_MAX_CHANGE_PERCENT,
  MIN_FOUND_SHARE,
  UNIX_BRAND,
  UNIX_CATEGORY_PATHS,
  UNIX_ORIGIN,
  isSyncDue,
  parseCategoryCards,
  parseProductPage,
  parseSitemap,
  planPriceUpdates,
  readShare,
  sitemapProductUrls,
  syncSummary,
  type Offer,
  type PriceChange,
  type SyncProduct,
} from "@/lib/unix-prices";

/**
 * Daily UNIX Fit price sync: reads prices and availability from unixfit.ru
 * and updates the matching products (see unix-prices.ts for the rules).
 * Scheduled from src/instrumentation.ts; the admin can also run it from
 * «Импорт / экспорт». Settings and the last result live in Setting rows.
 */

const ENABLED_KEY = "unixSync.enabled";
const MARKUP_KEY = "unixSync.markup";
const LAST_RUN_KEY = "unixSync.lastRun";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128 Safari/537.36";

export type SyncSettings = { enabled: boolean; markupPercent: number };

export type SyncResult = {
  at: string;
  trigger: "auto" | "manual";
  ok: boolean;
  error?: string;
  checked: number;
  read: number;
  updated: number;
  unchanged: number;
  changes: PriceChange[];
  held: PriceChange[];
  notFound: { id: string; name: string }[];
};

export async function getSyncSettings(): Promise<SyncSettings> {
  const rows = await prisma.setting
    .findMany({ where: { key: { in: [ENABLED_KEY, MARKUP_KEY] } } })
    .catch(() => []);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const markup = Number(map.get(MARKUP_KEY) ?? 0);
  return {
    enabled: map.get(ENABLED_KEY) !== "false",
    markupPercent: Number.isFinite(markup) ? markup : 0,
  };
}

function upsert(key: string, value: string) {
  return prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

export async function saveSyncSettings(s: Partial<SyncSettings>): Promise<void> {
  if (s.enabled !== undefined) await upsert(ENABLED_KEY, s.enabled ? "true" : "false");
  if (s.markupPercent !== undefined) await upsert(MARKUP_KEY, String(s.markupPercent));
}

export async function getLastRun(): Promise<SyncResult | null> {
  const row = await prisma.setting.findUnique({ where: { key: LAST_RUN_KEY } }).catch(() => null);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as SyncResult;
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET with retries. `null` = 404 (page gone); throws when it cannot be read. */
async function fetchPage(url: string, attempts = 4): Promise<string | null> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, "Accept-Language": "ru-RU,ru;q=0.9" },
        redirect: "follow",
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status === 404 || res.status === 410) return null;
      if (res.ok) return await res.text();
      lastError = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastError = e;
    }
    await sleep(2000 * (i + 1));
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/** Prices for our products: category cards first, then each product page. */
async function collectOffers(products: SyncProduct[]): Promise<Map<string, Offer | null>> {
  const wanted = new Set(products.map((p) => p.slug));
  const offers = new Map<string, Offer | null>();

  for (const path of UNIX_CATEGORY_PATHS) {
    const html = await fetchPage(`${UNIX_ORIGIN}/catalog/${path}/`).catch(() => null);
    if (!html) continue;
    for (const [slug, offer] of parseCategoryCards(html)) if (wanted.has(slug)) offers.set(slug, offer);
    await sleep(800);
  }

  const urls = new Map<string, string>();
  const index = await fetchPage(`${UNIX_ORIGIN}/sitemap.xml`).catch(() => null);
  for (const sitemap of index ? parseSitemap(index).filter((u) => u.endsWith(".xml")) : []) {
    const xml = await fetchPage(sitemap).catch(() => null);
    if (xml) for (const [slug, url] of sitemapProductUrls(parseSitemap(xml))) urls.set(slug, url);
  }

  for (const p of products) {
    if (offers.has(p.slug)) continue;
    const url = urls.get(p.slug);
    if (!url) continue; // not in their sitemap: unknown this time, skipped
    try {
      const html = await fetchPage(url);
      offers.set(p.slug, html === null ? null : parseProductPage(html));
      if (html !== null && offers.get(p.slug) === null) offers.delete(p.slug); // page without price markup
    } catch {
      // network trouble: leave the product as is
    }
    await sleep(700);
  }
  return offers;
}

async function saveResult(result: SyncResult): Promise<void> {
  await upsert(LAST_RUN_KEY, JSON.stringify(result)).catch((e) =>
    console.error("[unix-sync] could not save the result:", e),
  );
}

let running: Promise<SyncResult> | null = null;

export function isSyncRunning(): boolean {
  return running !== null;
}

/** Run the sync (one at a time). Never throws. */
export function runUnixPriceSync(trigger: SyncResult["trigger"]): Promise<SyncResult> {
  running ??= doSync(trigger).finally(() => {
    running = null;
  });
  return running;
}

async function doSync(trigger: SyncResult["trigger"]): Promise<SyncResult> {
  const base: SyncResult = {
    at: new Date().toISOString(),
    trigger,
    ok: false,
    checked: 0,
    read: 0,
    updated: 0,
    unchanged: 0,
    changes: [],
    held: [],
    notFound: [],
  };
  const adminUrl = `${SITE_URL}/admin/import`;
  try {
    const { markupPercent } = await getSyncSettings();
    const products = await prisma.product.findMany({
      where: { brand: UNIX_BRAND, condition: "new", priceOnRequest: false },
      select: { id: true, slug: true, name: true, priceCents: true, inStock: true },
    });
    base.checked = products.length;
    if (products.length === 0) {
      const result = { ...base, ok: true };
      await saveResult(result);
      return result;
    }

    const offers = await collectOffers(products);
    base.read = products.filter((p) => offers.get(p.slug)).length;
    if (readShare(products, offers) < MIN_FOUND_SHARE) {
      const result = {
        ...base,
        error: `С unixfit.ru удалось прочитать цены только ${base.read} из ${products.length} товаров. Похоже, сайт недоступен или изменился — цены не менялись.`,
      };
      await saveResult(result);
      await notifyManager("Цены UNIX Fit не обновлены", `⚠️ ${result.error}\n\n${adminUrl}`);
      return result;
    }

    const plan = planPriceUpdates(products, offers, {
      markupPercent,
      maxChangePercent: DEFAULT_MAX_CHANGE_PERCENT,
    });
    await prisma.$transaction(
      plan.updates.map((c) =>
        prisma.product.update({
          where: { id: c.id },
          data: { priceCents: c.toCents, inStock: c.toStock },
        }),
      ),
    );
    const result: SyncResult = {
      ...base,
      ok: true,
      updated: plan.updates.length,
      unchanged: plan.unchanged,
      changes: plan.updates,
      held: plan.held,
      notFound: plan.notFound,
    };
    await saveResult(result);
    const text = syncSummary(plan, adminUrl);
    if (text) await notifyManager("Цены UNIX Fit обновлены", text);
    return result;
  } catch (e) {
    console.error("[unix-sync] failed:", e);
    const result = { ...base, error: "Не удалось обновить цены: внутренняя ошибка. Подробности в журнале сервера." };
    await saveResult(result);
    return result;
  }
}

/** Admin «Применить»: apply the prices held back in the last run. */
export async function applyHeldPrices(ids?: string[]): Promise<number> {
  const last = await getLastRun();
  if (!last?.held.length) return 0;
  const chosen = last.held.filter((c) => !ids || ids.includes(c.id));
  await prisma.$transaction(
    chosen.map((c) => prisma.product.update({ where: { id: c.id }, data: { priceCents: c.toCents } })),
  );
  const rest = last.held.filter((c) => !chosen.includes(c));
  await saveResult({ ...last, held: rest, changes: [...last.changes, ...chosen] });
  return chosen.length;
}

const CHECK_EVERY_MS = 30 * 60 * 1000;
let scheduled = false;

/** Started once per server from instrumentation.ts. */
export function startUnixSyncScheduler(): void {
  if (scheduled) return;
  scheduled = true;
  const tick = async () => {
    try {
      const { enabled } = await getSyncSettings();
      if (!enabled || isSyncRunning()) return;
      const last = await getLastRun();
      if (isSyncDue(last ? new Date(last.at) : null, new Date())) await runUnixPriceSync("auto");
    } catch (e) {
      console.error("[unix-sync] scheduler tick failed:", e);
    }
  };
  setTimeout(tick, 2 * 60 * 1000).unref?.();
  setInterval(tick, CHECK_EVERY_MS).unref?.();
}
