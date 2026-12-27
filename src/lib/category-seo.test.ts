import { describe, expect, it } from "vitest";
import { CATEGORY_TEXT, categoryMeta, categoryStats, modelsWord } from "./category-seo";
import { parseInline } from "./articles";

describe("category seo", () => {
  it("declines 'модель'", () => {
    expect([1, 2, 5, 11, 21, 22, 25, 112].map(modelsWord)).toEqual([
      "модель", "модели", "моделей", "моделей", "модель", "модели", "моделей", "моделей",
    ]);
  });

  it("builds stats and meta from the catalog", () => {
    const stats = categoryStats([
      { priceCents: 1_760_000, inStock: true, brand: "UNIX Fit" },
      { priceCents: 0, inStock: false, brand: "Technogym" },
      { priceCents: 2_000_000, inStock: false, brand: "UNIX Fit" },
    ]);
    expect(stats).toEqual({ count: 3, minPriceCents: 1_760_000, inStock: 1, brands: ["Technogym", "UNIX Fit"] });
    const meta = categoryMeta("Беговые дорожки", stats);
    expect(meta.title).toBe("Беговые дорожки — купить в Москве: 3 модели от 17 600 ₽ | SPORT LINER");
    expect(meta.description).toBe(
      "Беговые дорожки Technogym и UNIX Fit для дома и фитнес-клуба: 3 модели от 17 600 ₽, 1 в наличии в Москве. Доставка по Москве и России, гарантия, помощь в выборе.",
    );
    expect(categoryMeta("Скамьи", categoryStats([])).title).toBe("Скамьи — купить в Москве | SPORT LINER");
  });

  it("keeps guide texts sane", () => {
    for (const [slug, text] of Object.entries(CATEGORY_TEXT)) {
      expect([slug, text.paragraphs.length > 0]).toEqual([slug, true]);
      for (const p of text.paragraphs) {
        for (const seg of parseInline(p)) if (seg.href) expect(seg.href.startsWith("/")).toBe(true);
      }
    }
  });
});
