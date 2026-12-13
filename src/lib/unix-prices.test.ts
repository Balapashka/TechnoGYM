import { describe, expect, it } from "vitest";
import {
  applyMarkup,
  isSyncDue,
  parseCategoryCards,
  parseProductPage,
  parseSitemap,
  planPriceUpdates,
  readShare,
  sitemapProductUrls,
  slugFromUrl,
  slugify,
  syncSummary,
  type Offer,
  type SyncProduct,
} from "./unix-prices";

const card = (url: string, price: string, availability = "InStock") => `
<div class="product-item-container" itemscope itemtype="https://schema.org/Product">
  <meta itemprop="name" content="Товар">
  <link itemprop="url" href="${url}">
  <meta itemprop="sku" content="X">
  <div itemprop="offers" itemscope itemtype="https://schema.org/Offer">
    <link itemprop="url" href="${url}">
    <meta itemprop="price" content="${price}">
    <meta itemprop="priceCurrency" content="RUB">
    <link itemprop="availability" href="https://schema.org/${availability}">
  </div>
</div>`;

const product = (slug: string, priceCents: number, inStock = true): SyncProduct => ({
  id: slug,
  slug,
  name: slug,
  priceCents,
  inStock,
});

describe("slugs", () => {
  it("matches the catalog builder", () => {
    expect(slugify("Беговая дорожка UNIX Fit R-280")).toBe("begovaya-dorozhka-unix-fit-r-280");
    expect(slugFromUrl("https://unixfit.ru/catalog/begovye_dorozhki/ultraslim-series/begovaya-dorozhka-unixfit-r-280/")).toBe(
      "begovaya-dorozhka-unixfit-r-280",
    );
    expect(slugFromUrl("/catalog/x/item_one/?a=1")).toBe("item-one");
  });
});

describe("parsing", () => {
  it("reads the sitemap", () => {
    const xml = `<urlset><url><loc>https://unixfit.ru/catalog/begovye_dorozhki/</loc></url>
      <url><loc>https://unixfit.ru/catalog/begovye_dorozhki/s/begovaya-dorozhka-unix-fit-r-280/</loc></url></urlset>`;
    const map = sitemapProductUrls(parseSitemap(xml));
    expect(map.get("begovaya-dorozhka-unix-fit-r-280")).toContain("r-280");
  });

  it("takes the page's own product, not related ones", () => {
    const html = `<h1>R-280</h1>${card("https://unixfit.ru/catalog/a/r-280/", "29600.00")}${card(
      "https://unixfit.ru/catalog/a/other/",
      "550.00",
      "OutOfStock",
    )}`;
    expect(parseProductPage(html)).toEqual({ priceCents: 2_960_000, inStock: true });
    expect(parseProductPage("<html>no markup</html>")).toBeNull();
    expect(parseProductPage(card("/x/", "0"))).toBeNull();
  });

  it("reads category cards", () => {
    const html = card("https://unixfit.ru/catalog/a/s/r-240h/", "27900.00") + card("/catalog/a/s/r-50/", "9990.50", "OutOfStock");
    const offers = parseCategoryCards(html);
    expect(offers.get("r-240h")).toEqual({ priceCents: 2_790_000, inStock: true });
    expect(offers.get("r-50")).toEqual({ priceCents: 999_050, inStock: false });
  });
});

describe("planPriceUpdates", () => {
  const offers = (entries: [string, Offer | null][]) => new Map(entries);

  it("applies small changes, holds big jumps, skips unread products", () => {
    const plan = planPriceUpdates(
      [product("a", 100_000), product("b", 100_000), product("c", 100_000), product("d", 100_000), product("e", 100_000)],
      offers([
        ["a", { priceCents: 110_000, inStock: true }],
        ["b", { priceCents: 200_000, inStock: false }],
        ["c", { priceCents: 100_000, inStock: true }],
        ["d", null],
      ]),
    );
    expect(plan.updates).toEqual([
      expect.objectContaining({ slug: "a", toCents: 110_000 }),
      expect.objectContaining({ slug: "b", toCents: 100_000, toStock: false }),
    ]);
    expect(plan.held).toEqual([expect.objectContaining({ slug: "b", toCents: 200_000 })]);
    expect(plan.notFound).toEqual([{ id: "d", name: "d" }]);
    expect(plan.unchanged).toBe(1);
  });

  it("applies the markup in whole roubles", () => {
    expect(applyMarkup(2_960_000, 0)).toBe(2_960_000);
    expect(applyMarkup(2_960_000, -3)).toBe(2_871_200);
    expect(applyMarkup(999_050, 5)).toBe(1_049_000);
    const plan = planPriceUpdates([product("a", 2_871_200)], offers([["a", { priceCents: 2_960_000, inStock: true }]]), {
      markupPercent: -3,
    });
    expect(plan.unchanged).toBe(1);
  });

  it("measures how much was read", () => {
    const list = [product("a", 1), product("b", 1)];
    expect(readShare(list, offers([["a", { priceCents: 1, inStock: true }]]))).toBe(0.5);
    expect(readShare([], offers([]))).toBe(1);
  });
});

describe("syncSummary", () => {
  it("is silent when nothing changed", () => {
    expect(syncSummary({ updates: [], held: [], notFound: [], unchanged: 5 }, "u")).toBeNull();
  });

  it("lists changes", () => {
    const text = syncSummary(
      {
        updates: [
          { id: "a", slug: "a", name: "Дорожка", fromCents: 3_000_000, toCents: 3_150_000, fromStock: true, toStock: true },
        ],
        held: [{ id: "b", slug: "b", name: "Велотренажёр", fromCents: 100_000, toCents: 900_000, fromStock: true, toStock: true }],
        notFound: [],
        unchanged: 0,
      },
      "https://x/admin/import",
    )!;
    expect(text).toContain("↑ Дорожка: 30 000 ₽ → 31 500 ₽");
    expect(text).toContain("Не применены");
    expect(text).toContain("https://x/admin/import");
  });
});

describe("isSyncDue", () => {
  const at = (iso: string) => new Date(iso);
  it("runs first time, early morning Moscow, or after a long gap", () => {
    expect(isSyncDue(null, at("2026-12-13T10:00:00Z"))).toBe(true);
    // last run 01:00 UTC yesterday; now 01:30 UTC = 04:30 MSK, 24.5 h later
    expect(isSyncDue(at("2026-12-12T01:00:00Z"), at("2026-12-13T01:30:00Z"))).toBe(true);
    // 22 h later but 23:00 MSK: wait for the morning
    expect(isSyncDue(at("2026-12-12T22:00:00Z"), at("2026-12-13T20:00:00Z"))).toBe(false);
    expect(isSyncDue(at("2026-12-13T01:00:00Z"), at("2026-12-13T05:00:00Z"))).toBe(false);
    expect(isSyncDue(at("2026-12-12T00:00:00Z"), at("2026-12-13T07:00:00Z"))).toBe(true);
  });
});
