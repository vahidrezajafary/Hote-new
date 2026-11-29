import { adminText, adminTemplate } from "@/lib/admin-text";
import { useLang as useAdminLocale } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Languages, Loader2, RotateCcw, Save, Images } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useLang, isRtl, langName, type Lang, type L3 } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { apiTranslateMenuText } from "@/lib/api.functions";
import { heroSlides, DEFAULT_SLIDES, type HeroSlideText } from "@/lib/hero-slides";
import { LangPicker } from "./LangPicker";
import { HotelMediaEditor } from "./HotelSettingsTab";
import { hotelSettings, type HotelSettings } from "@/lib/hotel-settings";
import lobby from "@/assets/slide-lobby-guests.jpg";
import dining from "@/assets/slide-restaurant-guests.jpg";
import spa from "@/assets/slide-spa-guests.jpg";

const IMGS = [lobby, dining, spa];
const KEYS = ["kicker", "title", "sub"] as const;
const LABEL = { kicker: "برچسب کوچک بالا", title: "عنوان اصلی", sub: "متن زیر عنوان" };
const MAX = { kicker: 60, title: 120, sub: 300 };
const field = "w-full rounded-xl border border-input bg-background/60 px-3 py-2 text-sm outline-none focus:border-primary";

export function HomeSlidesTab() {
 const adminLang = useAdminLocale().lang;

  const { t } = useLang(); const { db, token, saveHeroSlides, saveHotelSettings } = useStore();
  const [hotel, setHotel] = useState<HotelSettings>(() => hotelSettings(db.hotel));
  const sourceLang=db.market?.staffLanguage ?? "fa";
  const [showTranslations,setShowTranslations]=useState(false);
  const translateFn = useServerFn(apiTranslateMenuText);
  const [slides, setSlides] = useState<HeroSlideText[]>(() => heroSlides(db.slides));
  const [other, setOther] = useState<Lang>(sourceLang === "en" ? "fa" : "en");
  const [busy, setBusy] = useState(false); const [translating, setTranslating] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (!dirty) { setSlides(heroSlides(db.slides)); setHotel(hotelSettings(db.hotel)); } }, [db.slides, db.hotel, dirty]);
  const set = (i: number, k: keyof HeroSlideText, l: Lang, v: string) => { setDirty(true); setSlides((s) => s.map((x, j) => j === i ? { ...x, [k]: { ...x[k], [l]: v } } : x)); };
  const save = async () => { setBusy(true); try { await saveHeroSlides(slides); await saveHotelSettings(hotel); setDirty(false); toast.success(t("menu_saved")); } catch { toast.error(t("menu_save_error")); } setBusy(false); };
  const translate = async () => {
    if (!token) return; setDirty(true); setTranslating(true);
    try {
      const fields: Record<string, string> = {}; slides.forEach((s, i) => KEYS.forEach((k) => { fields[`${i}_${k}`] = s[k][sourceLang] ?? ""; }));
      const r = await translateFn({ data: { token, fields, sourceLang } });
      setSlides((cur) => cur.map((s, i) => { const n = { ...s }; KEYS.forEach((k) => { const v: L3 = { ...s[k] }; for (const [l, f] of Object.entries(r)) { const tx = f[`${i}_${k}`]; if (tx) (v as Record<string, string>)[l] = tx; } n[k] = v; }); return n; }));
      toast.success(t("auto_translate_done"));
    } catch { toast.error(t("auto_translate_error")); } finally { setTranslating(false); }
  };
  const input = (i: number, k: (typeof KEYS)[number], l: Lang) => { const p = { dir: isRtl(l) ? "rtl" as const : "ltr" as const, maxLength: MAX[k], value: slides[i]?.[k][l] ?? "", onChange: (e: { target: { value: string } }) => set(i, k, l, e.target.value) }; return k === "sub" ? <textarea rows={3} className={field} {...p} /> : <input className={`${field} h-10`} {...p} />; };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="admin-section-title"><Images />{t("home_slides")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="rounded-xl border border-border px-4 py-2.5 text-sm" onClick={()=>setShowTranslations(v=>!v)}>{adminLang==="tr"?"Misafir çevirileri":"ترجمه‌های مهمان"}</button>
          {showTranslations && <LangPicker exclude={[sourceLang]} value={other} onChange={setOther} />}
          {showTranslations && <button disabled={translating} onClick={translate} className="inline-flex items-center gap-2 rounded-xl border border-primary/50 px-4 py-2.5 text-sm disabled:opacity-60">{translating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}{adminLang==="tr"?"Çevirileri oluştur":"ساخت ترجمه‌ها"}</button>}
          <button onClick={() => { setDirty(true); setSlides(structuredClone(DEFAULT_SLIDES)); }} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm"><RotateCcw className="h-4 w-4" />{adminText(adminLang,"متن پیش‌فرض")}</button>
          <button disabled={busy} onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-gold disabled:opacity-60"><Save className="h-4 w-4" />{t("save")}</button>
        </div>
      </div>
      {slides.map((_, i) => (
        <div key={i} className="admin-tile grid gap-5 p-4 lg:grid-cols-[240px_1fr]">
          <HotelMediaEditor fallback={IMGS[i]} label={`${i + 1}`} value={hotel.media[`slide-${i}`]} onChange={media => { setDirty(true); setHotel(v => ({ ...v, media: { ...v.media, [`slide-${i}`]: media } })); }} />
          <div className="space-y-3">
            {KEYS.map((k) => (
              <div key={k} className={showTranslations?"grid gap-4 md:grid-cols-2":"grid gap-2"}>
                <label className="space-y-1"><span className="text-xs text-muted-foreground">{adminText(adminLang,LABEL[k])} · {langName(sourceLang)} ★</span>{input(i, k, sourceLang)}</label>
                {showTranslations && <label className="space-y-1"><span className="text-xs text-muted-foreground">{adminText(adminLang,LABEL[k])} · {langName(other)}</span>{input(i, k, other)}</label>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
