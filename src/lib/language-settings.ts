import { z } from "zod";
import { LANG_CODES, type Lang, type L3 } from "./i18n";
import type { MenuItem } from "./seed";

export const languageSettingsSchema = z.object({ site: z.array(z.enum(LANG_CODES)).min(1).max(99), menus: z.record(z.string().max(64), z.array(z.enum(LANG_CODES)).max(99)), locales: z.record(z.string(), z.record(z.string(), z.string())).optional() });
export type LanguageSettings = z.infer<typeof languageSettingsSchema>;
export function languageSettings(value?: LanguageSettings): LanguageSettings {
  return value ?? { site: [...LANG_CODES], menus: {} };
}
export function menuLanguages(value: LanguageSettings | undefined, dept: string): Lang[] {
  const s = languageSettings(value);
  return s.menus[dept] ?? s.site;
}
export function changeLanguage(value: LanguageSettings | undefined, code: Lang, enabled: boolean, scope: string, departments: string[]): LanguageSettings {
  const old = languageSettings(value);
  const set = (list: Lang[]) => enabled ? [...new Set([...list, code])] : list.filter(l => l !== code);
  const site = scope === "site" ? set(old.site) : enabled ? set(old.site) : old.site;
  if (!site.length) throw new Error("At least one site language is required");
  const ids = scope === "site" || scope === "all" ? departments : [scope];
  return { ...old, site, menus: { ...Object.fromEntries(departments.map(id => [id, menuLanguages(old, id)])), ...old.menus, ...Object.fromEntries(ids.map(id => [id, set(menuLanguages(old, id))])) } };
}
export function itemLabels(item: MenuItem): Record<string, L3> {
  return { name: item.name, desc: item.desc, ...(item.details ? { about: item.details.about, contents: item.details.contents } : {}) };
}
export function translationCoverage(items: MenuItem[], lang: Lang) {
  const fields = items.flatMap(item => Object.values(itemLabels(item))).filter(v => v.fa.trim());
  return { translated: fields.filter(v => v[lang]?.trim()).length, total: fields.length };
}