import turkish from "./admin-tr.json";
const labels: Record<string, [string, string]> = {
  "سنتی و محلی": ["Traditional & local", "أطباق تقليدية ومحلية"], "بستنی و محلی": ["Ice cream & local desserts", "المثلجات والحلويات المحلية"],
  "کباب‌ها": ["Kebabs", "الكباب"], "خورش‌ها": ["Stews", "اليخنات"], "پلوها و چلوها": ["Rice dishes", "أطباق الأرز"],
  "ماهی و دریایی": ["Fish & seafood", "الأسماك والمأكولات البحرية"], "پاستا و ریزوتو": ["Pasta & risotto", "المعكرونة والريزوتو"],
  "برگر و ساندویچ": ["Burgers & sandwiches", "البرغر والسندويشات"], "دسرهای رستورانی": ["Desserts", "الحلويات"],
  "سوپ‌ها": ["Soups", "الشوربات"], "سالادها": ["Salads", "السلطات"], "پیش‌غذاها": ["Starters", "المقبلات"],
  "پیتزاها": ["Pizzas", "البيتزا"], "نوشیدنی‌های گرم": ["Hot drinks", "المشروبات الساخنة"], "نوشیدنی‌ها": ["Drinks", "المشروبات"],
  "سایر": ["Other", "أخرى"],
};
// Custom group names remain exactly as entered by the hotel; never invent a translation.
export function guestGroupLabel(group: string, lang: string): string {
  if (lang === "fa") return group;
  if (lang === "tr") return (turkish as Record<string,string>)[group] || labels[group]?.[0] || group;
  return labels[group]?.[lang === "ar" ? 1 : 0] || group;
}
