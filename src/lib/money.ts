import { marketRules, type Market } from "./market";
import { useCallback } from "react";
import { useLang, type Lang } from "./i18n";
import { useStore } from "./store";
import { DEFAULT_RATES, type Rates } from "./seed";
import { LANG_CURRENCY } from "./currencies";

const LRI = "\u2066", PDI = "\u2069";
/** Toman per 1 unit of a currency, or 0 when the manager has not set it. */
export function rateFor(code: string, rates: Rates): number {
  if (code === "USD") return rates.usd; if (code === "SAR") return rates.sar;
  return rates.fx?.[code] ?? 0;
}
export function currencyFor(lang: Lang, rates: Rates): string { return rates.langCurrency?.[lang] ?? LANG_CURRENCY[lang] ?? "USD"; }
function fmt(amount: number, code: string) {
  const big = amount >= 100;
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency: code, currencyDisplay: "narrowSymbol", minimumFractionDigits: big ? 0 : 2, maximumFractionDigits: big ? 0 : 2 }).format(amount); }
  catch { return `${amount.toFixed(big ? 0 : 2)} ${code}`; }
}
/** Persian: toman only. Other languages: toman plus the language's own currency when its rate is set, otherwise toman plus dollars. */
export function formatMoney(toman: number, lang: Lang, rates: Rates = DEFAULT_RATES, market?: Market, displayCurrency?: string): string {
  const rules = marketRules(market);
  if (rules.country === "TR") {
    const amount = toman / 100;
    const base = new Intl.NumberFormat(lang, {style:"currency",currency:"TRY",minimumFractionDigits:2,maximumFractionDigits:2}).format(amount);
    const code = displayCurrency ?? currencyFor(lang,rates);
    const rate = rateFor(code,rates);
    if(code === "TRY" || !(rate>0)) return base;
    return `${LRI}${base} · ≈ ${fmt(amount/rate,code)}${PDI}`;
  }
  if (lang === "fa") return `${new Intl.NumberFormat("fa-IR").format(Math.round(toman))} تومان`;
  const t = `${new Intl.NumberFormat("en-US").format(Math.round(toman))} Toman`;
  const code = currencyFor(lang, rates); const r = rateFor(code, rates);
  const local = r > 0 ? fmt(toman / r, code) : rates.usd > 0 ? fmt(toman / rates.usd, "USD") : "";
  return local ? `${LRI}${local} · ${t}${PDI}` : t;
}
export function useMoney() {
  const { lang } = useLang(); const { db } = useStore();
  return useCallback((toman: number) => formatMoney(toman, lang, db.rates, db.market), [lang, db.rates, db.market]);
}

export { formatBaseMoney } from "./market";
