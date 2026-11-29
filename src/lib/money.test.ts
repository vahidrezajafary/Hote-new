import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";

const r = { usd: 260000, sar: 507 };
const W = (s: string) => `\u2066${s}\u2069`;
describe("formatMoney", () => {
  it("shows toman only in Persian", () => { expect(formatMoney(1450000, "fa", r)).toBe("۱٬۴۵۰٬۰۰۰ تومان"); });
  it("English shows dollars plus toman", () => { expect(formatMoney(520000, "en", r)).toBe(W("$2.00 · 520,000 Toman")); });
  it("Arabic shows riyal plus toman at 507 toman per riyal", () => { expect(formatMoney(507000, "ar", r)).toBe(W("1,000 SAR · 507,000 Toman").replace("1,000 SAR", new Intl.NumberFormat("en-US",{style:"currency",currency:"SAR",currencyDisplay:"narrowSymbol",maximumFractionDigits:0}).format(1000))); });
  it("falls back to toman plus dollars when the language currency has no rate", () => { expect(formatMoney(520000, "tr", r)).toBe(W("$2.00 · 520,000 Toman")); });
  it("uses the language currency when its rate is set", () => { expect(formatMoney(520000, "tr", { ...r, fx: { TRY: 5200 } })).toBe(W(new Intl.NumberFormat("en-US",{style:"currency",currency:"TRY",currencyDisplay:"narrowSymbol",maximumFractionDigits:0}).format(100) + " · 520,000 Toman")); });
  it("honours a manager's per-language currency choice", () => { expect(formatMoney(520000, "en", { ...r, fx: { GBP: 260000 }, langCurrency: { en: "GBP" } })).toBe(W("£2.00 · 520,000 Toman")); });
});
