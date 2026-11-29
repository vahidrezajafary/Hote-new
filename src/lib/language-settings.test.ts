import { describe, expect, it } from "vitest";
import { changeLanguage, languageSettings, menuLanguages, translationCoverage } from "./language-settings";
import { LANGS } from "./i18n";
describe("language activation", () => {
  const initial = { site: ["fa" as const], menus: {} };
  it("enables the 99 guest languages for new installations", () => {
    expect(LANGS).toHaveLength(99);
    expect(languageSettings().site).toEqual(LANGS.map(language => language.code));
    expect(menuLanguages(undefined, "restaurant")).toHaveLength(99);
  });
  it("activates a language beyond the original 20 for site and menus", () => {
    const s = changeLanguage(initial, "sv", true, "site", ["cafe"]);
    expect(s.site).toContain("sv");
    expect(menuLanguages(s, "cafe")).toContain("sv");
  });
  it("site activation adds language to every department", () => {
    const s = changeLanguage(initial, "de", true, "site", ["cafe", "spa"]);
    expect(s.site).toEqual(["fa", "de"]);
    expect(menuLanguages(s, "cafe")).toEqual(["fa", "de"]);
    expect(menuLanguages(s, "spa")).toEqual(["fa", "de"]);
  });
  it("department activation also enables the site without changing other menus", () => {
    const s = changeLanguage(initial, "fr", true, "cafe", ["cafe", "spa"]);
    expect(s.site).toContain("fr");
    expect(menuLanguages(s, "cafe")).toContain("fr");
    expect(menuLanguages(s, "spa")).not.toContain("fr");
  });
  it("global menu removal preserves site language", () => {
    const s = changeLanguage({ site: ["fa", "de"], menus: {} }, "de", false, "all", ["cafe", "spa"]);
    expect(s.site).toContain("de");
    expect(menuLanguages(s, "spa")).not.toContain("de");
  });
  it("cannot remove the final site language", () => expect(() => changeLanguage(initial, "fa", false, "site", [])).toThrow());
  it("coverage checks descriptions as well as names", () => {
    expect(translationCoverage([{ id: "1", deptId: "cafe", price: 0, name: { fa: "چای", en: "Tea", ar: "", de: "Tee" }, desc: { fa: "گرم", en: "Hot", ar: "" } }], "de")).toEqual({ translated: 1, total: 2 });
  });
});