// Fills ONLY missing interface strings in src/locales/<lang>.json for every catalog language,
// using the hotel's own Gemini key (hotel_ai_settings). Re-run after adding new UI text.
// Usage: bun scripts/translate-ui.ts [lang ...]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { entries } from "../src/lib/assistant-settings";
import { translateFields } from "../src/lib/gemini.server";

const src = readFileSync("src/lib/i18n.tsx", "utf8");
const D: Record<string, string> = {};
for (const m of src.matchAll(/^\s+(\w+): \[\s*("(?:[^"\\]|\\.)*")/gm)) D[m[1]] = JSON.parse(m[2]);
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as never;
const secret = process.env.AI_SETTINGS_ENCRYPTION_KEY!;
const want = process.argv.slice(2);
const langs = entries.map(e => e[0] as string).filter(l => !["en", "ar", "fa"].includes(l) && (!want.length || want.includes(l)));

async function one(lang: string) {
  const file = `src/locales/${lang}.json`;
  const cur: Record<string, string> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const missing = Object.keys(D).filter(k => !cur[k]?.trim());
  for (let i = 0; i < missing.length; i += 80) {
    const chunk = Object.fromEntries(missing.slice(i, i + 80).map(k => [k, D[k]]));
    for (let a = 0; a < 3; a++) {
      try { Object.assign(cur, await translateFields(sb, secret, chunk, "en" as never, lang as never)); break; }
      catch (e) { if (a === 2) console.error(lang, "failed", String(e)); else await new Promise(r => setTimeout(r, 3000)); }
    }
  }
  const ordered = Object.fromEntries(Object.keys(D).filter(k => cur[k]).map(k => [k, cur[k]]));
  writeFileSync(file, JSON.stringify(ordered, null, 1) + "\n");
  console.log(lang, `${Object.keys(ordered).length}/${Object.keys(D).length}`);
}
const queue = [...langs];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) { await one(queue.shift()!); await new Promise(r => setTimeout(r, 6000)); } }));
