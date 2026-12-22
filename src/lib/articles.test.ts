import { describe, expect, it } from "vitest";
import { ARTICLES, getArticle } from "@/content/articles";
import { articleProblems, formatArticleDate, parseInline, readingMinutes, sortArticles } from "./articles";

describe("parseInline", () => {
  it("splits internal links", () => {
    expect(parseInline("Все [дорожки](/category/treadmills) тут.")).toEqual([
      { text: "Все " },
      { text: "дорожки", href: "/category/treadmills" },
      { text: " тут." },
    ]);
    expect(parseInline("без ссылок")).toEqual([{ text: "без ссылок" }]);
    // external links are not turned into anchors
    expect(parseInline("[x](https://evil.example)")).toEqual([{ text: "[x](https://evil.example)" }]);
  });
});

describe("articles content", () => {
  it("has valid, unique articles", () => {
    expect(ARTICLES.length).toBeGreaterThan(0);
    expect(new Set(ARTICLES.map((a) => a.slug)).size).toBe(ARTICLES.length);
    for (const a of ARTICLES) expect([a.slug, articleProblems(a)]).toEqual([a.slug, []]);
  });

  it("looks articles up and sorts newest first", () => {
    const first = ARTICLES[0];
    expect(getArticle(first.slug)).toBe(first);
    expect(getArticle("nope")).toBeNull();
    const sorted = sortArticles([
      { ...first, published: "2026-01-01" },
      { ...first, published: "2026-12-01" },
    ]);
    expect(sorted[0].published).toBe("2026-12-01");
  });

  it("formats dates and reading time", () => {
    expect(formatArticleDate("2026-12-23")).toBe("23 декабря 2026");
    expect(readingMinutes(ARTICLES[0])).toBeGreaterThanOrEqual(3);
  });
});
