/**
 * Daily UNIX Fit price sync — the pure part (parsing unixfit.ru pages,
 * deciding what to change, the summary text, the schedule). Network and
 * database live in unix-sync.ts.
 *
 * Our UNIX Fit products were imported from unixfit.ru (tools/catalog), and
 * their slug is the slugified last segment of the product's unixfit.ru URL —
 * that is how a page on their site is matched to a product here.
 */

export const UNIX_BRAND = "UNIX Fit";
export const UNIX_ORIGIN = "https://unixfit.ru";
/** Category pages: product cards with price microdata (also catch new URLs). */
export const UNIX_CATEGORY_PATHS = [
  "begovye_dorozhki",
  "velotrenazhery",
  "ellipticheskie_trenazhery",
  "grebnye-trenazhery",
  "kommercheskie-kardiotrenazhery",
  "domashnie-kompleksy",
  "kommercheskie-trenazhyery",
  "silovye-skami",
  "silovye-ramy",
];

/** A price jump bigger than this is not applied automatically. */
export const DEFAULT_MAX_CHANGE_PERCENT = 30;
/** Fewer products read than this share = their site changed; change nothing. */
export const MIN_FOUND_SHARE = 0.5;

const TRANSLIT: Record<string, string> = Object.fromEntries(
  [..."абвгдеёжзийклмнопрстуфхцчшщъыьэюя"].map((c, i) => [
    c,
    ["a","b","v","g","d","e","e","zh","z","i","y","k","l","m","n","o","p","r","s","t","u","f","kh","ts","ch","sh","shch","","y","","e","yu","ya"][i],
  ]),
);

/** Same rule as tools/catalog/build_catalog.py `slugify`. */
export function slugify(s: string): string {
  const latin = [...s.toLowerCase()].map((c) => TRANSLIT[c] ?? c).join("");
  return latin
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/^-|-$/g, "");
}

/** Our product slug for a unixfit.ru product URL. */
export function slugFromUrl(url: string): string {
  const path = url.split(/[?#]/)[0].replace(/\/+$/, "");
  return slugify(path.slice(path.lastIndexOf("/") + 1));
}

export type Offer = { priceCents: number; inStock: boolean };

function decodeEntities(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function priceToCents(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

const PRODUCT_MARK = 'itemtype="https://schema.org/Product"';

/** Every `<loc>` of a sitemap (index or URL set). */
export function parseSitemap(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decodeEntities(m[1]));
}

/** slug → product URL from the product sitemaps. */
export function sitemapProductUrls(urls: string[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const url of urls) {
    if (!/\/catalog\//.test(url) || /\.xml$/.test(url)) continue;
    map.set(slugFromUrl(url), url);
  }
  return map;
}

/**
 * The product a page is about: the first schema.org/Product block (later ones
 * are "related products"). null when the page has no price markup.
 */
export function parseProductPage(html: string): Offer | null {
  const start = html.indexOf(PRODUCT_MARK);
  if (start < 0) return null;
  const next = html.indexOf(PRODUCT_MARK, start + PRODUCT_MARK.length);
  const block = html.slice(start, next < 0 ? undefined : next);
  const price = priceToCents(block.match(/itemprop="price"\s+content="([^"]+)"/)?.[1]);
  if (price === null) return null;
  const availability = block.match(/itemprop="availability"\s+href="([^"]+)"/)?.[1] ?? "";
  return { priceCents: price, inStock: /\/InStock$/.test(availability) };
}

/** Product cards on a category page: slug → offer. */
export function parseCategoryCards(html: string): Map<string, Offer> {
  const offers = new Map<string, Offer>();
  const parts = html.split(PRODUCT_MARK).slice(1);
  for (const part of parts) {
    const url = part.match(/itemprop="url"\s+href="([^"]+)"/)?.[1];
    const price = priceToCents(part.match(/itemprop="price"\s+content="([^"]+)"/)?.[1]);
    if (!url || price === null) continue;
    const availability = part.match(/itemprop="availability"\s+href="([^"]+)"/)?.[1] ?? "";
    const slug = slugFromUrl(url);
    if (!offers.has(slug)) offers.set(slug, { priceCents: price, inStock: /\/InStock$/.test(availability) });
  }
  return offers;
}

/** Their price with the owner's markup (negative = discount), whole roubles. */
export function applyMarkup(cents: number, markupPercent: number): number {
  return Math.round((cents * (1 + markupPercent / 100)) / 100) * 100;
}

export type SyncProduct = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  inStock: boolean;
};

export type PriceChange = {
  id: string;
  slug: string;
  name: string;
  fromCents: number;
  toCents: number;
  fromStock: boolean;
  toStock: boolean;
};

export type SyncPlan = {
  /** Applied: price and/or availability. */
  updates: PriceChange[];
  /** Price jump too big — availability is applied, the price waits for the owner. */
  held: PriceChange[];
  /** Not on unixfit.ru any more (page gone). Nothing is changed. */
  notFound: { id: string; name: string }[];
  /** Read fine, nothing to change. */
  unchanged: number;
};

/**
 * `offers`: slug → offer, `null` = the page is gone, absent = could not be
 * read this time (network) — such products are simply skipped.
 */
export function planPriceUpdates(
  products: SyncProduct[],
  offers: Map<string, Offer | null>,
  { markupPercent = 0, maxChangePercent = DEFAULT_MAX_CHANGE_PERCENT } = {},
): SyncPlan {
  const plan: SyncPlan = { updates: [], held: [], notFound: [], unchanged: 0 };
  for (const p of products) {
    if (!offers.has(p.slug)) continue;
    const offer = offers.get(p.slug);
    if (!offer) {
      plan.notFound.push({ id: p.id, name: p.name });
      continue;
    }
    const target = applyMarkup(offer.priceCents, markupPercent);
    const change: PriceChange = {
      id: p.id,
      slug: p.slug,
      name: p.name,
      fromCents: p.priceCents,
      toCents: target,
      fromStock: p.inStock,
      toStock: offer.inStock,
    };
    const priceMoves = target !== p.priceCents;
    const stockMoves = offer.inStock !== p.inStock;
    if (!priceMoves && !stockMoves) {
      plan.unchanged += 1;
      continue;
    }
    const jump = p.priceCents > 0 ? Math.abs(target - p.priceCents) / p.priceCents : 1;
    if (priceMoves && jump * 100 > maxChangePercent) {
      plan.held.push(change);
      if (stockMoves) plan.updates.push({ ...change, toCents: p.priceCents });
      continue;
    }
    plan.updates.push(change);
  }
  return plan;
}

/** Share of products whose unixfit.ru page was read (found or confirmed gone). */
export function readShare(products: SyncProduct[], offers: Map<string, Offer | null>): number {
  if (products.length === 0) return 1;
  return products.filter((p) => offers.get(p.slug)).length / products.length;
}

function rub(cents: number): string {
  return `${Math.round(cents / 100).toLocaleString("ru-RU").replace(/ /g, " ")} ₽`;
}

const MAX_LINES = 25;

function lines<T>(items: T[], line: (item: T) => string): string[] {
  const out = items.slice(0, MAX_LINES).map(line);
  if (items.length > MAX_LINES) out.push(`…и ещё ${items.length - MAX_LINES}`);
  return out;
}

/**
 * Manager summary, or null when there is nothing to report (no daily noise
 * when nothing changed).
 */
export function syncSummary(plan: SyncPlan, adminUrl: string): string | null {
  const priced = plan.updates.filter((c) => c.toCents !== c.fromCents);
  const stocked = plan.updates.filter((c) => c.toStock !== c.fromStock);
  if (!priced.length && !stocked.length && !plan.held.length && !plan.notFound.length) return null;
  const out = ["🔄 Цены UNIX Fit сверены с unixfit.ru"];
  if (priced.length) {
    out.push("", `Цены обновлены (${priced.length}):`);
    out.push(
      ...lines(priced, (c) => `${c.toCents > c.fromCents ? "↑" : "↓"} ${c.name}: ${rub(c.fromCents)} → ${rub(c.toCents)}`),
    );
  }
  if (stocked.length) {
    out.push("", "Наличие:");
    out.push(...lines(stocked, (c) => `${c.toStock ? "✅ в наличии" : "⏳ под заказ"}: ${c.name}`));
  }
  if (plan.held.length) {
    out.push("", `⚠️ Не применены, цена изменилась слишком сильно (${plan.held.length}):`);
    out.push(...lines(plan.held, (c) => `${c.name}: ${rub(c.fromCents)} → ${rub(c.toCents)}`));
    out.push("Проверьте и примените в админке, раздел «Импорт / экспорт».");
  }
  if (plan.notFound.length) {
    out.push("", "Больше нет на unixfit.ru (на сайте не менялись):");
    out.push(...lines(plan.notFound, (p) => p.name));
  }
  out.push("", adminUrl);
  return out.join("\n");
}

const MOSCOW_OFFSET_MS = 3 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

/**
 * Run once a day in the morning, Moscow time (04:00–12:00), and in any case
 * when the last run is more than 30 hours old (server was down).
 */
export function isSyncDue(lastRunAt: Date | null, now: Date, startHour = 4): boolean {
  if (!lastRunAt) return true;
  const since = now.getTime() - lastRunAt.getTime();
  if (since >= 30 * HOUR) return true;
  if (since < 20 * HOUR) return false;
  const moscowHour = new Date(now.getTime() + MOSCOW_OFFSET_MS).getUTCHours();
  return moscowHour >= startHour && moscowHour < 12;
}
