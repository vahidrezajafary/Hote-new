import { describe, it, expect } from "vitest";
import { LANG_CODES } from "./i18n";
import { DEFAULT_SLIDES } from "./hero-slides";
import { bundledSlideTranslations, readySlideTranslation } from "./bundled-slide-translations";

describe("ready slide translations on language activation", () => {
  it("covers all default slide fields in all 96 extra languages without AI", async () => {
    for (const code of LANG_CODES.filter(c => !["fa", "en", "ar"].includes(c))) {
      const dictionary = await bundledSlideTranslations(code);
      for (const slide of DEFAULT_SLIDES) for (const label of Object.values(slide)) {
        expect(readySlideTranslation(label, dictionary), `${code}: ${label.en}`).toBeTruthy();
      }
    }
  });
  it("does not reuse translations after manager edits the source", async () => {
    const dictionary = await bundledSlideTranslations("tr");
    expect(readySlideTranslation({ ...DEFAULT_SLIDES[0]!.title, fa: "متن تازه" }, dictionary)).toBeUndefined();
  });
});
