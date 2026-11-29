import { francAll } from "franc-min";
import { iso6393 } from "iso-639-3";
import { CONVERSATION_LANGUAGES } from "./assistant-settings";

const catalog = new Set<string>(CONVERSATION_LANGUAGES.map((l) => l.code));
const isoMap = new Map(iso6393.filter((l) => l.iso6391).map((l) => [l.iso6393, l.iso6391]));
const aliases: Record<string, string> = { pes: "fa", arb: "ar", cmn: "zh", zlm: "ms", fil: "tl" };
const allowed = [...isoMap].filter(([, code]) => code && catalog.has(code)).map(([code]) => code).concat(Object.keys(aliases));

/** Presentation only: ambiguous fragments keep the last known language. */
export function detectConversationLanguage(text: string, previous: string): string {
  const value = text.trim();
  if (!/\p{L}/u.test(value)) return previous;
  if (/[\u0600-\u06ff]/.test(value)) {
    if (/[پچژگک]/.test(value) || /(?:می[‌ ]|لطفاً|ممنون|برای|سلام خوبی)/.test(value)) return "fa";
    if (/[أةإى]/.test(value) || /(?:مرحبا|شكرا|أريد|كيف|من فضلك)/.test(value)) return "ar";
    if (previous === "fa" || previous === "ar") return previous;
  }
  if (/\b(hello|please|thanks|thank you|I would|can you|how are|yes|no)\b/i.test(value) && !/[^\u0000-\u024f\s\p{P}]/u.test(value)) return "en";
  if (value.replace(/[^\p{L}]/gu, "").length < 12) return previous;
  const scores = francAll(value, { only: allowed, minLength: 12 });
  const top = scores[0];
  if (!top || top[0] === "und" || (scores[1] && top[1] - scores[1][1] < 0.08)) return previous;
  const code = aliases[top[0]] ?? isoMap.get(top[0]);
  return code && catalog.has(code) ? code : previous;
}