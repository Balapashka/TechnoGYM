/**
 * Blog articles (/blog). Content lives in src/content/articles/*.ts as typed
 * data — no CMS, no markdown dependency. A paragraph may hold internal links
 * written as [text](/path); `parseInline` turns them into segments.
 */

export type ArticleBlock =
  | { t: "p"; text: string }
  | { t: "h2"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "note"; text: string }
  /** Live product cards from the catalog (current price and stock). */
  | { t: "products"; title?: string; slugs: string[] };

export type Article = {
  slug: string;
  /** <h1> and the search result title. */
  title: string;
  /** Meta description, 120–160 characters. */
  description: string;
  /** ISO date, YYYY-MM-DD. */
  published: string;
  updated?: string;
  /** Short lead shown in the list and under the title. */
  lead: string;
  blocks: ArticleBlock[];
};

export type InlineSegment = { text: string; href?: string };

const LINK = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;

/** "See [treadmills](/category/treadmills)." → text and link segments. Only site-relative links. */
export function parseInline(text: string): InlineSegment[] {
  const out: InlineSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[1], href: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Newest first. */
export function sortArticles(list: Article[]): Article[] {
  return [...list].sort((a, b) => b.published.localeCompare(a.published));
}

/** Problems with an article (empty = fine). Used by the content test. */
export function articleProblems(a: Article): string[] {
  const problems: string[] = [];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)) problems.push("slug: латиница, цифры и дефисы");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.published)) problems.push("published: YYYY-MM-DD");
  if (a.description.length < 70 || a.description.length > 170) problems.push("description: 70–170 символов");
  if (a.title.length > 90) problems.push("title: не длиннее 90 символов");
  if (!a.blocks.some((b) => b.t === "h2")) problems.push("нужен хотя бы один подзаголовок h2");
  return problems;
}

/** Plain text of the article, for reading time. */
export function articleText(a: Article): string {
  return a.blocks
    .map((b) =>
      b.t === "ul" ? b.items.join(" ") : b.t === "products" ? "" : b.text,
    )
    .join(" ")
    .replace(LINK, "$1");
}

/** Minutes to read at ~180 words a minute, at least 1. */
export function readingMinutes(a: Article): number {
  const words = articleText(a).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

/** "2026-12-23" → "23 декабря 2026". */
export function formatArticleDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  return `${d} ${months[m - 1]} ${y}`;
}
