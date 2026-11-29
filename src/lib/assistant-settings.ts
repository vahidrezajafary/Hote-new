import { z } from "zod";

// Conversation catalog, independent of the three translated interface languages.
export const entries = [
  ["fa","IR"],["ar","SA"],["en","GB"],["af","ZA"],["sq","AL"],["am","ET"],["hy","AM"],["az","AZ"],["eu","ES"],["be","BY"],
  ["bn","BD"],["bs","BA"],["bg","BG"],["my","MM"],["ca","ES"],["zh","CN"],["hr","HR"],["cs","CZ"],["da","DK"],["nl","NL"],
  ["et","EE"],["fi","FI"],["fr","FR"],["gl","ES"],["ka","GE"],["de","DE"],["el","GR"],["gu","IN"],["he","IL"],["hi","IN"],
  ["hu","HU"],["is","IS"],["id","ID"],["ga","IE"],["it","IT"],["ja","JP"],["jv","ID"],["kn","IN"],["kk","KZ"],["km","KH"],
  ["ko","KR"],["ku","IQ"],["ky","KG"],["lo","LA"],["lv","LV"],["lt","LT"],["mk","MK"],["ms","MY"],["ml","IN"],["mt","MT"],
  ["mr","IN"],["mn","MN"],["ne","NP"],["no","NO"],["ps","AF"],["pl","PL"],["pt","PT"],["pa","IN"],["ro","RO"],["ru","RU"],
  ["sr","RS"],["si","LK"],["sk","SK"],["sl","SI"],["so","SO"],["es","ES"],["sw","TZ"],["sv","SE"],["tl","PH"],["ta","IN"],
  ["te","IN"],["th","TH"],["tr","TR"],["uk","UA"],["ur","PK"],["uz","UZ"],["vi","VN"],["cy","GB"],["xh","ZA"],["yo","NG"],
  ["zu","ZA"],["ha","NG"],["ig","NG"],["mg","MG"],["mi","NZ"],["sm","WS"],["sn","ZW"],["st","LS"],["su","ID"],["tg","TJ"],
  ["tk","TM"],["tt","RU"],["ug","CN"],["yi","IL"],["ny","MW"],["lb","LU"],["ht","HT"],["sd","PK"],["or","IN"],
] as const;
export const CONVERSATION_LANGUAGES = entries.map(([code, country]) => ({ code, country }));
export type AssistantSettings = { languages: string[]; flags: Record<string, string>; hiddenFlags?: string[] };
export const FLAG_ROTATION_MS = 3000;
export const DEFAULT_ASSISTANT: AssistantSettings = { languages: entries.map(([code]) => code), flags: Object.fromEntries(entries), hiddenFlags: [] };
const codes = new Set<string>(entries.map(([code]) => code));
export const FLAG_COUNTRIES = [...new Set([...entries.map(([, country]) => country), "US", "AE", "CA", "AU", "BR", "AT", "CH", "EG", "AF", "NZ"])].sort();
export const assistantSettingsSchema = z.object({
  languages: z.array(z.string().refine((code) => codes.has(code))).min(1).max(99).refine((list) => new Set(list).size === list.length),
  flags: z.record(z.string().refine((code) => codes.has(code)), z.string().refine((country) => FLAG_COUNTRIES.includes(country))),
  hiddenFlags: z.array(z.string().refine((code) => codes.has(code))).max(99).optional(),
});
export function assistantSettings(value?: AssistantSettings): AssistantSettings {
  const result = assistantSettingsSchema.safeParse(value);
  return result.success ? { ...result.data, languages: [...DEFAULT_ASSISTANT.languages], flags: { ...DEFAULT_ASSISTANT.flags, ...result.data.flags }, hiddenFlags: result.data.hiddenFlags ?? [] } : { languages: [...DEFAULT_ASSISTANT.languages], flags: { ...DEFAULT_ASSISTANT.flags }, hiddenFlags: [] };
}
export function rotatingFlags(settings: AssistantSettings) { return CONVERSATION_LANGUAGES.filter((l) => !settings.hiddenFlags?.includes(l.code)); }
export function setAllFlagVisibility(settings: AssistantSettings, visible: boolean): AssistantSettings {
  return { ...settings, hiddenFlags: visible ? [] : CONVERSATION_LANGUAGES.map((l) => l.code) };
}
export function setFlagVisibility(settings: AssistantSettings, code: string, visible: boolean): AssistantSettings {
  return { ...settings, hiddenFlags: visible ? (settings.hiddenFlags ?? []).filter((c) => c !== code) : [...new Set([...(settings.hiddenFlags ?? []), code])] };
}
export function matchesCountrySearch(country: string, query: string, locale: string) {
  const normalize = (s: string) => s.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").trim();
  const names = [country, ...[locale, "fa", "ar", "en"].map((l) => new Intl.DisplayNames([l], { type: "region" }).of(country) ?? country)];
  return names.some((name) => normalize(name).includes(normalize(query)));
}
export function flagEmoji(country: string) { return /^[A-Z]{2}$/.test(country) ? [...country].map((c) => String.fromCodePoint(127397 + c.charCodeAt(0))).join("") : "🌐"; }
export function languageName(code: string, locale: string) { return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code; }
export function orderWasSaved(response: Record<string, unknown>) { return response["ok"] === true && Number.isInteger(response["orderNumber"]) && Number(response["orderNumber"]) > 0; }