import { describe, expect, it } from "vitest";
import { MIN_FILL_MS, leadSpamReason, spamComment } from "./lead-spam";

const human = { elapsedMs: 25_000, phone: "+79156190350" };

describe("leadSpamReason", () => {
  it("passes a normal lead", () => {
    expect(leadSpamReason(human)).toBeNull();
    expect(leadSpamReason({ ...human, comment: "Интересует T-1500, доставка в Казань?" })).toBeNull();
    // asks for WhatsApp but no repeated number — could be a person
    expect(leadSpamReason({ ...human, comment: "Удобнее в WhatsApp" })).toBeNull();
  });

  it("flags forms filled too fast or posted directly", () => {
    expect(leadSpamReason({ ...human, elapsedMs: 800 })).toContain("0.8");
    expect(leadSpamReason({ ...human, elapsedMs: MIN_FILL_MS })).toBeNull();
    expect(leadSpamReason({ phone: "+79156190350" })).toContain("в обход");
  });

  it("flags the 'write to WhatsApp/MAX <same number>' pattern", () => {
    expect(
      leadSpamReason({
        ...human,
        comment: "Если не получится дозвониться, напишите мне в макс или ватсап +79156190350",
      }),
    ).toContain("шаблон");
    expect(
      leadSpamReason({
        elapsedMs: 9000,
        phone: "+79202734377",
        comment: "Могу не ответить, если что, пишите в WhatsApp +7 (920) 273-43-77",
      }),
    ).toContain("шаблон");
  });

  it("flags outside links and foreign-language pitches", () => {
    const domain =
      "Hi sportliner.store Team, The domain sportliners.com is currently available and could be a strong match for sportliner.store. You can view more information here: domainlions.net/domains/sportliners.com/acaq";
    expect(leadSpamReason({ ...human, comment: domain })).toContain("ссылка");
    expect(leadSpamReason({ ...human, comment: "Смотрите https://example.com/offer" })).toContain("ссылка");
    expect(leadSpamReason({ ...human, comment: "We can boost your SEO rankings fast, reply for a free audit today" })).toContain("иностранном");
  });

  it("keeps real buyers who mention our site or models", () => {
    expect(leadSpamReason({ ...human, comment: "Интересует https://sportliner.store/product/begovaya-dorozhka-unix-fit-r-240h" })).toBeNull();
    expect(leadSpamReason({ ...human, comment: "Нужна UNIX Fit MX-850 version 2.0 Space Grey, есть в наличии?" })).toBeNull();
    expect(leadSpamReason({ ...human, comment: "Technogym Run Personal" })).toBeNull();
  });

  it("builds the admin note", () => {
    expect(spamComment("x", "текст")).toBe("⚠️ Похоже на спам (x).\nтекст");
    expect(spamComment("x")).toBe("⚠️ Похоже на спам (x).");
  });
});
