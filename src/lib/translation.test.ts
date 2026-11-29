import { describe, expect, it } from "vitest";
import { targetLanguage, displayedMessage, type TranslatedMessage } from "./translation";

describe("Hotel translation routing", () => {
  it("uses installation language for staff while preserving each guest's language", () => {
    expect(targetLanguage("guest", "restaurant", "fi", {restaurant:"ar"}, "tr")).toBe("tr");
    expect(targetLanguage("staff", "restaurant", "fi", {restaurant:"ar"}, "tr")).toBe("fi");
    expect(targetLanguage("guest", "restaurant", "en", {restaurant:"ar"}, "fa")).toBe("fa");
  });
  it("sends an English guest's message to the restaurant in Persian by default", () => {
    expect(targetLanguage("guest", "restaurant", "en", {})).toBe("fa");
  });
  it("sends a Persian staff reply back in the guest's English", () => {
    expect(targetLanguage("staff", "restaurant", "en", { restaurant: "fa" })).toBe("en");
  });
  it("keeps department languages independent", () => {
    const languages = { restaurant: "ar", cafe: "fa" } as const;
    expect(targetLanguage("guest", "restaurant", "en", languages)).toBe("ar");
    expect(targetLanguage("guest", "cafe", "en", languages)).toBe("fa");
  });
  it("keeps the original available after translation", () => {
    const m: TranslatedMessage = { id: "a", from: "g", text: "No milk please", translated: "بدون شیر لطفاً", lang: "en", target: "fa", at: 0, state: "done" };
    expect(displayedMessage(m, false)).toBe("بدون شیر لطفاً");
    expect(displayedMessage(m, true)).toBe("No milk please");
  });
});
