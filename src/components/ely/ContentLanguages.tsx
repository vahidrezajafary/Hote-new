import { adminText, adminTemplate } from "@/lib/admin-text";
import { useLang as useAdminLocale } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { CheckCircle2, Save, ChevronDown, Globe2, Languages, LoaderCircle, Search, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { LANGS, useLang, type Lang } from "@/lib/i18n";
import { languageSettings, menuLanguages, translationCoverage } from "@/lib/language-settings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { CountryFlag } from "./CountryFlag";

export function ContentLanguages({ deptId, selectedScope }: { deptId?: string; selectedScope?: string }) {
 const adminLang = useAdminLocale().lang;

  const { db, setLanguage } = useStore(); const { lang, tl } = useLang();
  const scope = selectedScope ?? deptId ?? "site"; const [open, setOpen] = useState(!deptId);
  const [filter, setFilter] = useState("all"); const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<Lang | null>(null); const [error, setError] = useState("");
  const [pending, setPending] = useState<Partial<Record<Lang, boolean>>>({});
  const [seconds, setSeconds] = useState(0); const [done, setDone] = useState(false);
  useEffect(() => { if (!busy) return; const timer = setInterval(() => setSeconds(s => s + 1), 1000); return () => clearInterval(timer); }, [Boolean(busy)]);
  useEffect(() => { setPending({}); setDone(false); setError(""); }, [scope]);
  const ui = (fa: string, en: string, ar: string) => lang === "tr" ? adminText(lang,fa) : lang === "fa" ? fa : lang === "ar" ? ar : en;
  const settings = languageSettings(db.languages);
  const savedActive = (code: Lang) => scope === "site" ? settings.site.includes(code) : scope === "all" ? db.depts.every(d => menuLanguages(settings, d.id).includes(code)) : menuLanguages(settings, scope).includes(code);
  const active = (code: Lang) => pending[code] ?? savedActive(code);
  const selectAll = (enabled: boolean) => {
    const next: Partial<Record<Lang, boolean>> = {};
    for (const { code } of LANGS) {
      const mixed = scope === "all" && db.depts.some(d => menuLanguages(settings, d.id).includes(code)) && !savedActive(code);
      if (enabled !== savedActive(code) || mixed) next[code] = enabled;
    }
    setPending(next);
    setDone(false);
    setError("");
  };
  const items = db.menu.filter(m => scope === "site" || scope === "all" || m.deptId === scope);
  const regions = new Intl.DisplayNames([lang], { type: "region" });
  const save = async () => {
    if (busy || (scope === "site" && !LANGS.some(l => active(l.code)))) return;
    setError(""); setDone(false); setSeconds(0);
    const changes = Object.entries(pending).sort((a, b) => Number(b[1]) - Number(a[1]));
    try { for (const [code, enabled] of changes) { setBusy(code as Lang); await setLanguage(code as Lang, Boolean(enabled), scope); setPending(p => { const next = { ...p }; delete next[code as Lang]; return next; }); } setDone(true); toast.success(ui(adminText(adminLang,"زبان‌ها ذخیره شدند"), "Languages saved", adminText(adminLang,"تم حفظ اللغات"))); }
    catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(ui(adminText(adminLang,"ذخیرهٔ برخی تغییرات کامل نشد. موارد باقی‌مانده را دوباره ذخیره کنید؛ برای زبان تازه، ترجمه و اتصال هوش مصنوعی را بررسی کنید."), "Some changes could not be saved. Retry the remaining changes; check translation and AI access for new languages.", adminText(adminLang,"تعذر حفظ بعض التغييرات. أعد حفظ التغييرات المتبقية وتحقق من الترجمة والاتصال للغات الجديدة.")) + (message === "provider_denied" ? ui(adminText(adminLang," دسترسی Gemini مسدود است."), " Gemini access is denied.", adminText(adminLang," الوصول إلى Gemini مرفوض.")) : ""));
    } finally { setBusy(null); }
  };
  const title = deptId ? ui(adminText(adminLang,"زبان‌های این منو"), "Languages for this menu", adminText(adminLang,"لغات هذه القائمة")) : ui(adminText(adminLang,"زبان‌های سایت و منوها"), "Website & menu languages", adminText(adminLang,"لغات الموقع والقوائم"));
  const count = LANGS.filter(l => active(l.code)).length;
  return <section className="space-y-4">
    {deptId ? <Button type="button" variant="ghost" className="h-auto w-full justify-between whitespace-normal px-0 py-2 text-start" aria-expanded={open} onClick={() => setOpen(!open)}><span className="flex items-center gap-2"><Languages />{title}<span className="admin-count">{count} / {LANGS.length}</span></span><ChevronDown className={open ? "rotate-180" : ""} /></Button> : <div className="flex justify-end"><span className="admin-count">{count} / {LANGS.length}</span></div>}
    {open && <>
      <div className="flex flex-wrap gap-2"><div className="relative min-w-40 flex-1"><Search className="absolute start-3 top-3 size-4 text-muted-foreground" /><Input className="ps-9" value={search} onChange={e => setSearch(e.target.value)} aria-label={ui(adminText(adminLang,"جستجوی زبان یا کشور"), "Search language or country", adminText(adminLang,"بحث لغة أو دولة"))} placeholder={ui(adminText(adminLang,"جستجوی زبان یا کشور"), "Search language or country", adminText(adminLang,"بحث لغة أو دولة"))} /></div>{["all", "active", "inactive"].map(f => <Button type="button" key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>{f === "all" ? ui(adminText(adminLang,"همه"), "All", adminText(adminLang,"الكل")) : f === "active" ? ui(adminText(adminLang,"فعال"), "Active", adminText(adminLang,"نشط")) : ui(adminText(adminLang,"غیرفعال"), "Inactive", adminText(adminLang,"غير نشط"))}</Button>)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={Boolean(busy)} onClick={() => selectAll(true)}>{ui(adminText(adminLang,"انتخاب همه"), "Select all", adminText(adminLang,"تحديد الكل"))}</Button>
        <Button type="button" variant="outline" disabled={Boolean(busy)} onClick={() => selectAll(false)}>{ui(adminText(adminLang,"لغو انتخاب همه"), "Deselect all", adminText(adminLang,"إلغاء تحديد الكل"))}</Button>
        <Button type="button" className="sm:ms-auto" disabled={Boolean(busy) || !Object.keys(pending).length || (scope === "site" && count === 0)} onClick={() => void save()}><Save />{ui(adminText(adminLang,"ذخیرهٔ زبان‌های انتخاب‌شده"), "Save selected languages", adminText(adminLang,"حفظ اللغات المحددة"))} {Object.keys(pending).length > 0 && `(${Object.keys(pending).length})`}</Button>
      </div>
      {scope === "site" && count === 0 && <p role="status" className="text-sm text-muted-foreground">{ui(adminText(adminLang,"برای ذخیره، حداقل یک زبان انتخاب کنید."), "Select at least one language to save.", adminText(adminLang,"حدد لغة واحدة على الأقل للحفظ."))}</p>}
      {busy && <div role="status" className="flex items-center gap-3 rounded-lg border border-primary bg-muted p-4 text-sm text-primary"><LoaderCircle className="size-6 animate-spin" /><span>{ui(adminText(adminLang,"در حال ذخیرهٔ زبان‌ها"), "Saving languages", adminText(adminLang,"جارٍ حفظ اللغات"))} · {LANGS.find(l => l.code === busy)?.label}</span><time className="ms-auto tabular-nums" dir="ltr">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</time></div>}
      {done && <p role="status" className="flex items-center gap-2 text-sm text-primary"><CheckCircle2 />{ui(adminText(adminLang,"تمام شد؛ زبان‌های انتخاب‌شده ذخیره شدند."), "Complete; selected languages saved.", adminText(adminLang,"اكتمل؛ تم حفظ اللغات المحددة."))}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{LANGS.filter(l => (filter === "all" || active(l.code) === (filter === "active")) && `${l.label} ${l.code} ${regions.of(l.country)}`.toLowerCase().includes(search.toLowerCase())).map(l => {
        const checked = active(l.code); const coverage = translationCoverage(items, l.code); const mixed = scope === "all" && !checked && db.depts.some(d => menuLanguages(settings, d.id).includes(l.code));
        return <label key={l.code} className="flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border border-border bg-muted/40 p-3"><Checkbox aria-label={`${title} · ${l.label}`} checked={pending[l.code] === undefined && mixed ? "indeterminate" : checked} disabled={Boolean(busy)} onCheckedChange={v => { setDone(false); setError(""); setPending(p => { const next = { ...p }; if ((v === true) === savedActive(l.code) && !mixed) delete next[l.code]; else next[l.code] = v === true; return next; }); }} /><CountryFlag country={l.country} className="w-8 shrink-0" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{l.label}</span><span className="block truncate text-xs text-muted-foreground">{regions.of(l.country)} · {pending[l.code] !== undefined ? ui(adminText(adminLang,"در انتظار ذخیره"), "Pending save", adminText(adminLang,"بانتظار الحفظ")) : mixed ? ui(adminText(adminLang,"برخی منوها"), "Some menus", adminText(adminLang,"بعض القوائم")) : checked ? ui(adminText(adminLang,"فعال"), "Active", adminText(adminLang,"نشط")) : ui(adminText(adminLang,"غیرفعال"), "Inactive", adminText(adminLang,"غير نشط"))}</span><span className="block text-xs text-muted-foreground">{ui(adminText(adminLang,"متن‌های ترجمه‌شده"), "Translated fields", adminText(adminLang,"النصوص المترجمة"))}: <b dir="ltr">{coverage.translated} / {coverage.total}</b></span></span></label>;
      })}</div>
    </>}
  </section>;
}
