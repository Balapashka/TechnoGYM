/** Longest description a product list carries — enough for the quick view. */
export const LIST_DESCRIPTION_MAX = 280;

/** First paragraph, cut at a word. */
export function teaser(text: string, max = LIST_DESCRIPTION_MAX): string {
  const first = text.trim().split(/\n+/)[0];
  if (first.length <= max) return first;
  const cut = first.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > max / 2 ? space : max).replace(/[\s,.;:–—-]+$/, "")}…`;
}

/**
 * Products for a page that lists many of them. Every card is serialised into
 * the page for hydration, and full descriptions made /category/all 1.7 MB —
 * slow for visitors and search robots. Apply after any full-text search.
 */
export function forList<T extends { description: string }>(products: T[]): T[] {
  return products.map((p) => ({ ...p, description: teaser(p.description) }));
}
