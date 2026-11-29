import { z } from "zod";

export const marketSchema = z.object({
  country: z.enum(["IR", "TR"]),
  staffLanguage: z.enum(["fa", "tr", "en"]),
  calendar: z.enum(["persian", "gregory"]),
  dayCutoffMinutes: z.number().int().min(0).max(720),
});
export type Market = z.infer<typeof marketSchema>;
export const IR_MARKET: Market = { country: "IR", staffLanguage: "fa", calendar: "persian", dayCutoffMinutes: 0 };
export const TR_MARKET: Market = { country: "TR", staffLanguage: "tr", calendar: "gregory", dayCutoffMinutes: 0 };
export function marketOf(input?: unknown): Market { return input == null ? IR_MARKET : marketSchema.parse(input); }
export function marketRules(input?: Market) {
  const m = marketOf(input);
  return { ...m, currency: m.country === "TR" ? "TRY" : "IRT", scale: m.country === "TR" ? 2 : 0, timeZone: m.country === "TR" ? "Europe/Istanbul" : "Asia/Tehran" };
}
/** Parse a major-unit input exactly; never round money or multiply binary fractions. */
export function parseMoneyInput(input: string, market?: Market): number {
  const { scale } = marketRules(market);
  const text = input.trim().replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/٬/g, "").replace(/٫/g, ".");
  if (!/^\d+(?:\.\d+)?$/.test(text)) throw new Error("invalid_amount");
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > scale) throw new Error("amount_precision");
  const n = Number(whole) * 10 ** scale + Number(fraction.padEnd(scale, "0") || "0");
  if (!Number.isSafeInteger(n) || n > 1e12) throw new Error("amount_limit");
  return n;
}
export function moneyInputValue(units: number, market?: Market): string {
  if (!Number.isSafeInteger(units)) throw new Error("invalid_amount");
  const { scale } = marketRules(market);
  return (units / 10 ** scale).toFixed(scale);
}
export function hotelWorkDate(instant: Date, market?: Market): string {
  const { timeZone, dayCutoffMinutes } = marketRules(market);
  const parts = new Intl.DateTimeFormat("en-CA", {timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(instant);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  const local = new Date(Date.UTC(Number(p["year"]), Number(p["month"])-1, Number(p["day"])));
  if (Number(p["hour"])*60+Number(p["minute"])<dayCutoffMinutes) local.setUTCDate(local.getUTCDate()-1);
  return local.toISOString().slice(0,10);
}

export function formatBaseMoney(units: number, lang: string, market?: Market): string {
 const rule = marketRules(market);
 if(rule.country === "IR") return `${new Intl.NumberFormat(lang).format(units)} ${lang==="fa"?"تومان":"Toman"}`;
 return new Intl.NumberFormat(lang,{style:"currency",currency:"TRY",minimumFractionDigits:2,maximumFractionDigits:2}).format(units/100);
}
