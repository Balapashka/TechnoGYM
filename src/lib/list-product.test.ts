import { describe, expect, it } from "vitest";
import { LIST_DESCRIPTION_MAX, forList, teaser } from "./list-product";
import { productTitle, russianTerm } from "./model-terms";

describe("list products", () => {
  it("keeps a short first paragraph, cuts a long one at a word", () => {
    expect(teaser("Коротко.\n\nВторой абзац")).toBe("Коротко.");
    const cut = teaser("слово ".repeat(200));
    expect(cut.length).toBeLessThanOrEqual(LIST_DESCRIPTION_MAX + 1);
    expect(cut.endsWith("слово…")).toBe(true);
  });
  it("does not touch the source objects", () => {
    const src = [{ id: "1", description: "а\nб" }];
    expect(forList(src)).toEqual([{ id: "1", description: "а" }]);
    expect(src[0].description).toBe("а\nб");
  });
});

describe("model terms", () => {
  it("prefers the longer match and whole words", () => {
    expect(russianTerm("Силовой тренажёр Technogym Selection 900 Leg Curl")).toBe("сгибание ног");
    expect(russianTerm("Силовой тренажёр Technogym Pure Strength Standing Leg Curl")).toBe("сгибание ног стоя");
    expect(russianTerm("Selection 700 Dual Leg Curl / Extension")).toBe("сгибание и разгибание ног");
    expect(russianTerm("Technogym Pure Strength Incline Chest Press")).toBe("жим от груди под углом");
    expect(russianTerm("Беговая дорожка Technogym Skillmill")).toBeNull();
  });
  it("builds titles", () => {
    const base = { brand: "Technogym", condition: "new", priceOnRequest: true };
    expect(productTitle({ ...base, name: "Силовой тренажёр Technogym Artis Leg Curl" })).toBe(
      "Силовой тренажёр Technogym Artis Leg Curl (сгибание ног) — узнать цену, купить под заказ",
    );
    expect(productTitle({ name: "Дорожка", brand: "UNIX Fit", condition: "used", priceOnRequest: false })).toBe(
      "Дорожка (б/у) — купить в Москве",
    );
  });
});
