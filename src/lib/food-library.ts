import catalog from "./food-catalog.json";
import foodImages from "./food-images.json";
import turkishImages from "./food-images-tr.json";
import turkishCatalog from "./food-catalog-tr.json";
import spanishCatalog from "./food-catalog-es.json";
import italianCatalog from "./food-catalog-it.json";
import frenchCatalog from "./food-catalog-fr.json";
import saudiCatalog from "./food-catalog-sa.json";
import austrianCatalog from "./food-catalog-at.json";
import americanCatalog from "./food-catalog-us.json";
import germanCatalog from "./food-catalog-de.json";
import outletData from "./food-outlets.json";
import type { MenuItem } from "./seed";
import sampleTRY from "./sample-prices-tr.json";
import type { Market } from "./market";
export type FoodTemplate = { id: string; name: string; groups: string[]; cuisines: string[]; markets: string[]; price: number; desc: string; contents: string; outlets?: string[]; nativeName?: string; nativeLanguage?: string; searchTerms?: string[]; cat?: "food" | "hot" | "cold" };
const BASE_CATALOG: FoodTemplate[] = [...catalog as FoodTemplate[], ...turkishCatalog as FoodTemplate[], ...spanishCatalog as FoodTemplate[], ...italianCatalog as FoodTemplate[], ...frenchCatalog as FoodTemplate[], ...saudiCatalog as FoodTemplate[], ...austrianCatalog as FoodTemplate[], ...americanCatalog as FoodTemplate[], ...germanCatalog as FoodTemplate[]];
export const FOOD_OUTLETS = [{ code: "restaurant", name: "رستوران" }, { code: "fastfood", name: "فست‌فود" }, { code: "cafe", name: "کافه" }, { code: "lounge", name: "لانژ" }] as const;
export type FoodOutlet = typeof FOOD_OUTLETS[number]["code"];
const outletOverrides = outletData.overrides as Record<string, { outlets: string[]; markets?: string[] }>;
export const FOOD_CATALOG: FoodTemplate[] = [...BASE_CATALOG.map(f => {
  const patch = outletOverrides[f.id];
  return patch ? { ...f, outlets: patch.outlets, markets: [...new Set([...f.markets, ...(patch.markets ?? [])])] } : f;
}), ...outletData.items as FoodTemplate[]];
export const foodOutlets = (f: FoodTemplate): readonly string[] => f.outlets ?? ["restaurant"];
export const foodImage = (f: Pick<FoodTemplate, "id">, country?: string): string | undefined => (country === "TR" ? (turkishImages as Record<string,string>)[f.id] : undefined) ?? (foodImages as Record<string,string>)[f.id];
export const matchesOutlet = (f: FoodTemplate, outlet: FoodOutlet | "all") => outlet === "all" || foodOutlets(f).includes(outlet);
export const FOOD_GROUPS = [...new Set(FOOD_CATALOG.flatMap(f => f.groups))];
export const CUISINES = [{ code: "ir", name: "ایران", country: "IR" }, { code: "tr", name: "ترکیه", country: "TR" }, { code: "es", name: "اسپانیا", country: "ES" }, { code: "it", name: "ایتالیا", country: "IT" }, { code: "fr", name: "فرانسه", country: "FR" }, { code: "sa", name: "عربستان", country: "SA" }, { code: "at", name: "اتریش", country: "AT" }, { code: "us", name: "آمریکا", country: "US" }, { code: "de", name: "آلمان", country: "DE" }, { code: "international", name: "بین‌المللی", country: "" }];
export const normalizeFoodSearch = (value: string) => value.toLowerCase().replace(/[أإآٱ]/g, "ا").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/ß/g, "ss").replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200f\sـًٌٍَُِّْ]+/g, "");
const searchIndex = new WeakMap<FoodTemplate,string>();
export const foodMatches = (f: FoodTemplate, query: string) => { if (!query.trim()) return true; let text=searchIndex.get(f); if(text===undefined) {text=normalizeFoodSearch([f.name, f.nativeName ?? "", ...(f.searchTerms ?? []), f.desc, ...f.groups, ...[...new Set([...f.cuisines, ...f.markets])].map(c => CUISINES.find(s => s.code === c)?.name ?? c)].join(" ")); searchIndex.set(f,text); } return text.includes(normalizeFoodSearch(query)); };
const aliases: Record<string, string[]> = { "چلوکباب کوبیده": ["کباب کوبیده"], "جوجه‌کباب زعفرانی بدون استخوان": ["جوجه کباب"], "خورش قورمه‌سبزی": ["قورمه‌سبزی"], "خورش فسنجان با مرغ": ["فسنجان"], "سالاد سزار با مرغ گریل": ["سالاد سزار"], "چلو ساده": ["برنج ساده (اضافه)"] };
export const findTemplateItem = (items: MenuItem[], f: FoodTemplate) => items.find(i => i.libraryId === f.id) ?? items.find(i => [f.name, ...(aliases[f.name] ?? [])].some(n => normalizeFoodSearch(i.name.fa) === normalizeFoodSearch(n)));
export function templateFinder(items: MenuItem[]) {
  const ids = new Map<string,MenuItem>(), names = new Map<string,MenuItem>();
  for (const item of items) {
    if (item.libraryId && !ids.has(item.libraryId)) ids.set(item.libraryId,item);
    const name=normalizeFoodSearch(item.name.fa); if(!names.has(name)) names.set(name,item);
  }
  return (f: FoodTemplate) => ids.get(f.id) ?? itemsByName(f);
  function itemsByName(f: FoodTemplate) {
    const matches=[f.name,...(aliases[f.name]??[])].map(n=>names.get(normalizeFoodSearch(n))).filter((i): i is MenuItem=>!!i);
    return matches.length > 1 ? matches.sort((a,b)=>items.indexOf(a)-items.indexOf(b))[0] : matches[0];
  }
}
const catalogNames = new Map<string,FoodTemplate>();
const catalogIds = new Map(FOOD_CATALOG.map(f=>[f.id,f]));
for(const f of FOOD_CATALOG) for(const name of [f.name,...(aliases[f.name]??[])]) {
  const key=normalizeFoodSearch(name); if(!catalogNames.has(key))catalogNames.set(key,f);
}
export function menuGroupOf(item: MenuItem): string {
  if (item.menuGroup) return item.menuGroup;
  const template = (item.libraryId ? catalogIds.get(item.libraryId) : undefined) ?? catalogNames.get(normalizeFoodSearch(item.name.fa));
  if (template) return template.groups[0] ?? "سایر";
  const name = item.name.fa;
  if (name.includes("ماهی")) return "ماهی و دریایی";
  if (name.includes("پاستا") || name.includes("ریزوتو")) return "پاستا و ریزوتو";
  if (name.includes("برگر")) return "برگر و ساندویچ";
  if (name.includes("کیک") || name.includes("بستنی")) return "دسرهای رستورانی";
  return item.cat === "hot" ? "نوشیدنی‌های گرم" : item.cat === "cold" ? "نوشیدنی‌ها" : "سایر";
}
export const faLabel = (fa: string) => ({ fa, en: "", ar: "" });
export function templatePrice(f: FoodTemplate, market?: Market): number {
  if(market?.country!=="TR")return f.price;
  const lira=(sampleTRY.catalog as Record<string,number>)[f.id];
  if(lira===undefined)throw new Error("sample_price_missing");
  return lira*100;
}
export function templateToItem(f: FoodTemplate, deptId: string, id: string, group?: string, market?: Market): MenuItem {
  return { id, deptId, cat: f.cat ?? (f.groups.includes("نوشیدنی‌ها") ? "cold" : "food"), name: { ...faLabel(f.name), ...(f.nativeName && (f.nativeLanguage || f.cuisines.includes("tr")) ? { [f.nativeLanguage || "tr"]: f.nativeName } : {}) }, desc: faLabel(f.desc), price: templatePrice(f,market), priceIsSample:true, priceReviewRequired:false, menuGroup: group ?? f.groups[0], cuisines: [...f.cuisines], libraryId: f.id, image:foodImage(f,market?.country), imageRemoved: !foodImage(f,market?.country), sample: true, active: false,
    details: { about: faLabel(`${f.name}؛ ${f.desc}`), contents: faLabel(f.contents) } };
}
