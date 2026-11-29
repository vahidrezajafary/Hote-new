import { adminText, adminTemplate } from "@/lib/admin-text";
import { useLang as useAdminLocale } from "@/lib/i18n";
import { marketRules } from "@/lib/market";
import { useMemo, useState } from "react";
import { Coins, Save, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { CountryFlag } from "@/components/ely/CountryFlag";
import { CURRENCIES, LANG_CURRENCY } from "@/lib/currencies";
import { LANGS, useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { MoneyInput } from "@/components/ely/MoneyInput";
import { formatMoney } from "@/lib/money";

const REQUIRED = new Set(["USD", "SAR"]);

// One list: every currency has its toman rate and an on/off switch.
// Guests whose language uses a currency without an active rate see toman + dollars.
export function CurrencyRates() {
 const adminLang = useAdminLocale().lang;

  const { lang } = useLang(); const { db, saveRates } = useStore();
  const [saving,setSaving]=useState(false);
  const base=marketRules(db.market).currency;
  const fa = lang === "fa";
  const map = useMemo(() => ({ ...LANG_CURRENCY, ...(db.rates.langCurrency ?? {}) }) as Record<string, string>, [db.rates.langCurrency]);
  const [val, setVal] = useState<Record<string, string>>(() => ({
    ...Object.fromEntries(Object.entries(db.rates.fx ?? {}).map(([k, v]) => [k, String(v)])),
    USD: String(db.rates.usd), SAR: String(db.rates.sar),
  }));
  const [on, setOn] = useState<Set<string>>(() => new Set(["USD", "SAR", ...Object.keys(db.rates.fx ?? {})]));
  const [q, setQ] = useState("");
  const num = (c: string) => Number(val[c]);
  const active = (c: string) => on.has(c) && num(c) > 0;
  const langsOf = (c: string) => LANGS.filter(l => l.code !== "fa" && map[l.code] === c);
  const list = useMemo(() => CURRENCIES
    .filter(c => !q || `${c.code} ${c.en} ${c.fa}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(on.has(b.code) || REQUIRED.has(b.code)) - Number(on.has(a.code) || REQUIRED.has(a.code)) || langsOf(b.code).length - langsOf(a.code).length),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, map]);
  const valid = num("USD") > 0 && num("SAR") > 0;
  const fx = Object.fromEntries([...on].filter(c => !REQUIRED.has(c) && num(c) > 0).map(c => [c, num(c)])) as Record<string, number>;
  const save = async () => {
    if (!valid) return;
    setSaving(true);
    try { await saveRates({...db.rates,usd:num("USD"),sar:num("SAR"),fx,langCurrency:map});toast.success("✓"); } catch {toast.error((adminLang === "tr" ? adminText(adminLang, "ذخیرهٔ نرخ انجام نشد") : fa?"ذخیرهٔ نرخ انجام نشد":"Rates were not saved"));} finally {setSaving(false);}
  };
  const toggle = (c: string, v: boolean) => setOn(s => { const n = new Set(s); v ? n.add(c) : n.delete(c); return n; });
  const sampleRates = { ...db.rates, usd: num("USD") || db.rates.usd, sar: num("SAR") || db.rates.sar, fx, langCurrency: map };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="admin-section-title"><Coins />{(adminLang === "tr" ? adminText(adminLang, "نرخ ارز") : fa ? "نرخ ارز" : "Currency rates")}</h2>
        <div className="flex items-center gap-2">
          <div className="relative w-52"><Search className="absolute start-2 top-2.5 size-4 text-muted-foreground" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder={(adminLang === "tr" ? adminText(adminLang, "جستجوی ارز") : fa ? "جستجوی ارز" : "Search currency")} className="ps-8" /></div>
          <Button disabled={!valid || saving} onClick={()=>void save()}><Save />{(adminLang === "tr" ? adminText(adminLang, "ذخیره") : fa ? "ذخیره" : "Save")}</Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{base === "TRY" ? ((adminLang === "tr" ? adminText(adminLang, "هر واحد ارز خارجی چند لیر است؟ این نرخ‌ها فقط برای نمایش تقریبی قیمت به مهمان استفاده می‌شوند؛ تسویهٔ صندوق به لیر است.") : fa ? "هر واحد ارز خارجی چند لیر است؟ این نرخ‌ها فقط برای نمایش تقریبی قیمت به مهمان استفاده می‌شوند؛ تسویهٔ صندوق به لیر است." : "Enter TRY per foreign currency unit. Conversion is indicative; the cash ledger settles in TRY.")) : (adminLang === "tr" ? adminText(adminLang, "همهٔ قیمت‌های منو به تومان است (نه ریال). کنار هر ارز بنویسید ۱ واحدش چند تومان است و روشنش کنید. مهمانی که زبانش آن ارز را دارد، قیمت را به تومان و همان ارز می‌بیند؛ اگر ارزش خاموش باشد، به تومان و دلار.") : fa
        ? "همهٔ قیمت‌های منو به تومان است (نه ریال). کنار هر ارز بنویسید ۱ واحدش چند تومان است و روشنش کنید. مهمانی که زبانش آن ارز را دارد، قیمت را به تومان و همان ارز می‌بیند؛ اگر ارزش خاموش باشد، به تومان و دلار."
        : "All menu prices are in toman (not rial). Enter how many toman one unit is worth and switch it on. Guests see toman plus their currency; if it is off, toman plus dollars.")}</p>
      {db.rates.updatedAt && <p className="text-xs text-muted-foreground">{(adminLang === "tr" ? adminText(adminLang, "آخرین ثبت دستی نرخ:") : fa?"آخرین ثبت دستی نرخ:":"Last manual rate update:")} {new Date(db.rates.updatedAt).toLocaleString(lang,{timeZone:marketRules(db.market).timeZone})}</p>}
      <div className="grid max-h-[560px] gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
        {list.map(c => {
          const ls = langsOf(c.code); const req = REQUIRED.has(c.code); const isOn = req || on.has(c.code);
          return (
            <div key={c.code} className={`admin-tile space-y-2 p-3 text-sm ${isOn ? "" : "opacity-60"}`}>
              <div className="flex items-center gap-2">
                <CountryFlag country={c.country} className="h-4 w-6 shrink-0" />
                <span className="min-w-0 flex-1 truncate font-medium">{adminLang==="tr" ? new Intl.DisplayNames(["tr"],{type:"currency"}).of(c.code) : fa ? c.fa : c.en} <span className="text-xs text-muted-foreground">{c.code}</span></span>
                <Switch checked={isOn} disabled={req} onCheckedChange={v => toggle(c.code, v)} aria-label={c.code} />
              </div>
              <div className="flex items-center gap-2" dir="ltr">
                <span className="text-xs text-muted-foreground">1 {c.code} =</span>
                <MoneyInput decimals value={val[c.code] ?? ""} placeholder="—" disabled={!isOn}
                  onValueChange={v => setVal({ ...val, [c.code]: v })}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background/60 px-2 text-sm disabled:opacity-50" />
                <span className="text-xs text-muted-foreground">{base === "TRY" ? "TRY" : (adminLang === "tr" ? adminText(adminLang, "تومان") : fa ? "تومان" : "T")}</span>
              </div>
              {ls.length > 0 && <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                {ls.map(l => <span key={l.code} className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5"><CountryFlag country={l.country} className="h-3 w-4" />{l.label}</span>)}
                {active(c.code) && ls[0] && <span className="ms-auto">{(adminLang === "tr" ? adminText(adminLang, "نمونه برای مهمان:") : fa ? "نمونه برای مهمان:" : "Guest sees:")} <span dir="ltr">{formatMoney(base === "TRY" ? 19999 : 1450000, ls[0].code, sampleRates,db.market)}</span></span>}
              </div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
