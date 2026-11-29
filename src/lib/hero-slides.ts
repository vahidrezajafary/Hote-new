import { z } from "zod";
import { LANG_CODES, type L3 } from "./i18n";

export type HeroSlideText = { kicker: L3; title: L3; sub: L3 };
const l3 = (max: number) => z.object({ en: z.string().trim().max(max), ar: z.string().trim().max(max), fa: z.string().trim().max(max), ...Object.fromEntries(LANG_CODES.filter((l) => !["en", "ar", "fa"].includes(l)).map((l) => [l, z.string().trim().max(max).optional()])) });
export const heroSlidesSchema = z.array(z.object({ kicker: l3(60), title: l3(120), sub: l3(300) })).length(3);

export const DEFAULT_SLIDES: HeroSlideText[] = [
  { kicker: { en: "Reception · 24/7", ar: "الاستقبال · على مدار الساعة", fa: "پذیرش · شبانه‌روزی" },
    title: { en: "Speak your language. We'll understand.", ar: "تحدّث بلغتك، ونحن نفهمك", fa: "به زبان خودت بگو؛ ما می‌فهمیم" },
    sub: { en: "From Tokyo to Riyadh, every guest talks to our team in their own words — translated the moment they speak.", ar: "من طوكيو إلى الرياض، يتحدث كل ضيف مع فريقنا بلغته — بترجمة فورية لحظة الكلام.", fa: "از توکیو تا ریاض، هر مهمان با کلمات خودش با کارکنان ما حرف می‌زند و همان لحظه ترجمه می‌شود." } },
  { kicker: { en: "Restaurant · Café · Lounge", ar: "المطعم · المقهى · الصالة", fa: "رستوران · کافه · لانژ" },
    title: { en: "A taste of Isfahan, ordered in your words", ar: "نكهة أصفهان، تطلبها بكلماتك", fa: "طعم اصفهان، با زبان خودت سفارش بده" },
    sub: { en: "Menus, prices and orders in your language — from saffron rice to Persian tea, no misunderstandings.", ar: "القوائم والأسعار والطلبات بلغتك — من الأرز بالزعفران إلى الشاي الفارسي، دون أي سوء فهم.", fa: "منو، قیمت و سفارش به زبان شما؛ از چلوی زعفرانی تا چای ایرانی، بدون هیچ سوءتفاهمی." } },
  { kicker: { en: "Spa · Hammam · Halls", ar: "السبا · الحمام · القاعات", fa: "اسپا · حمام · سالن‌ها" },
    title: { en: "Unwind — we're listening in every language", ar: "استرخِ — نحن نصغي إليك بكل اللغات", fa: "آسوده باش؛ به هر زبانی، می‌شنویم" },
    sub: { en: "Book a massage, the hammam or a meeting hall by voice. Our concierge replies in your language, day or night.", ar: "احجز التدليك أو الحمام أو قاعة الاجتماعات بصوتك، ومساعدنا يردّ بلغتك ليلاً ونهاراً.", fa: "ماساژ، حمام سنتی یا سالن جلسه را با صدا رزرو کنید؛ دستیار ما شب و روز به زبان خودتان پاسخ می‌دهد." } },
];

export function heroSlides(v: unknown): HeroSlideText[] {
  const r = heroSlidesSchema.safeParse(v);
  if (!r.success) return DEFAULT_SLIDES;
  // Empty fields fall back to defaults so the homepage never shows blank text.
  return r.data.map((s, i) => {
    const d = DEFAULT_SLIDES[i];
    if (!d) return s;
    const f = (k: keyof HeroSlideText) => ({ ...s[k], en: s[k].en || d[k].en, ar: s[k].ar || d[k].ar, fa: s[k].fa || d[k].fa }) as L3;
    return { kicker: f("kicker"), title: f("title"), sub: f("sub") };
  });
}
