import { describe, it, expect } from "vitest";
import { heroSlides, DEFAULT_SLIDES } from "./hero-slides";
describe("hero slides", () => {
  it("keeps manager text and fills empty fields with defaults", () => {
    const s = structuredClone(DEFAULT_SLIDES); s[0]!.title.fa = "عنوان تازه"; s[1]!.sub.en = "";
    const r = heroSlides(s); expect(r[0]!.title.fa).toBe("عنوان تازه"); expect(r[1]!.sub.en).toBe(DEFAULT_SLIDES[1]!.sub.en);
  });
  it("falls back to defaults for invalid data", () => { expect(heroSlides([{}])).toBe(DEFAULT_SLIDES); });
});
