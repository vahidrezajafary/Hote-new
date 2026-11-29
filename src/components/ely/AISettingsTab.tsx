import { adminText, adminTemplate } from "@/lib/admin-text";
import { useLang as useAdminLocale } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Globe2, UtensilsCrossed, Flag, Users, KeyRound, Languages, LoaderCircle, Save, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store";
import { useLang, LANGS, type Lang, type TKey } from "@/lib/i18n";
import { apiAISettings, apiSaveAISettings } from "@/lib/api.functions";
import type { AISettings } from "@/lib/translation";
import { AssistantSettingsPanel } from "./AssistantSettings";
import { ContentLanguages } from "./ContentLanguages";
export function AISettingsTab({ section }: { section: "key" | "languages" }) {
 const adminLang = useAdminLocale().lang;

  const { db, token } = useStore(); const { t, tl, lang } = useLang();
  const load = useServerFn(apiAISettings); const save = useServerFn(apiSaveAISettings);
  const [settings, setSettings] = useState<AISettings | null>(null);
  const [languages, setLanguages] = useState<Record<string, Lang>>({});
  const [key, setKey] = useState("");
  const [textModel, setTextModel] = useState<string | null>(null);
  const [liveModel, setLiveModel] = useState<string | null>(null);
  const [interpreterModel, setInterpreterModel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<TKey | null>(null);
  const [languageTab, setLanguageTab] = useState("site");
  const [scope, setScope] = useState("site");
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const ui = (fa: string, en: string) => lang === "tr" ? adminText(lang,fa) : lang === "fa" ? fa : en;
  const pick = (tab: string, value: string) => { setLanguageTab(tab); setScope(value); setMenuOpen(null); };
  useEffect(() => {
    let active = true;
    if (token) void load({ data: { token } }).then((s) => {
      if (!active) return;
      setSettings(s); setLanguages(s.languages); setTextModel(s.textModel); setLiveModel(s.liveModel); setInterpreterModel(s.interpreterModel);
    }).catch(() => { if (active) setError("ai_translation_failed"); });
    return () => { active = false; };
  }, [load, token]);
  const submit = async () => {
    if (!token || busy) return;
    setBusy(true); setError(null);
    try {
      const result = await save({ data: { token, languages, textModel: key ? null : textModel, liveModel: key ? null : liveModel, interpreterModel: key ? null : interpreterModel, ...(key.trim() ? { key: key.trim() } : {}) } });
      if (!result.ok) { setError(`ai_${result.error ?? "translation_failed"}` as TKey); return; }
      setKey("");
      const s = await load({ data: { token } });
      setSettings(s); setTextModel(s.textModel); setLiveModel(s.liveModel); setInterpreterModel(s.interpreterModel); setLanguages(s.languages);
      toast.success(t("ai_saved"));
    } catch { setError("ai_translation_failed"); }
    finally { setBusy(false); }
  };
  const selectClass = "h-11 w-full rounded-md border border-input bg-background px-3 text-sm";
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-6">
      {section === "languages" && <>
        <nav aria-label={ui(adminText(adminLang,"تنظیمات زبان و ترجمه"), "Language and translation settings")} className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          {[{ id: "site", label: ui(adminText(adminLang,"زبان‌های سایت"), "Website languages"), Icon: Globe2, options: [{ value: "site", label: ui(adminText(adminLang,"کل سایت و همهٔ منوها"), "Entire site and all menus") }] }, { id: "menus", label: languageTab === "site" && scope !== "site" ? scope === "all" ? ui(adminText(adminLang,"همهٔ منوها"), "All menus") : tl(db.depts.find(d => d.id === scope)?.name) : ui(adminText(adminLang,"زبان‌های منوها"), "Menu languages"), Icon: UtensilsCrossed, options: [{ value: "all", label: ui(adminText(adminLang,"همهٔ منوها"), "All menus") }, ...db.depts.map(d => ({ value: d.id, label: tl(d.name) }))] }].map(group => <div key={group.id} className="relative" onMouseEnter={() => setMenuOpen(group.id)} onMouseLeave={() => setMenuOpen(null)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setMenuOpen(null); }}>
            <Button type="button" variant={languageTab === "site" && (group.id === "site" ? scope === "site" : scope !== "site") ? "default" : "ghost"} aria-haspopup="menu" aria-expanded={menuOpen === group.id} onFocus={() => setMenuOpen(group.id)} onClick={() => setMenuOpen(group.id)} onKeyDown={e => { if (e.key === "Escape") setMenuOpen(null); if (e.key === "ArrowDown") setMenuOpen(group.id); }}><group.Icon />{group.label}<ChevronDown className="size-3.5" /></Button>
            {menuOpen === group.id && <div role="menu" className="absolute start-0 top-full z-30 min-w-56 pt-2"><div className="max-h-80 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg">{group.options.map(option => <Button key={option.value} type="button" role="menuitem" variant={scope === option.value && languageTab === "site" ? "secondary" : "ghost"} className="h-10 w-full justify-start" onClick={() => pick("site", option.value)}>{option.label}</Button>)}</div></div>}
          </div>)}
          <Button type="button" variant={languageTab === "robot" ? "default" : "ghost"} onClick={() => pick("robot", scope)}><Flag />{ui(adminText(adminLang,"پرچم‌های ربات"), "Mascot flags")}</Button>
          <Button type="button" variant={languageTab === "staff" ? "default" : "ghost"} onClick={() => pick("staff", scope)}><Users />{ui(adminText(adminLang,"زبان کارکنان"), "Staff languages")}</Button>
        </nav>
        {languageTab === "site" && <ContentLanguages key={scope} selectedScope={scope} />}
        {languageTab === "robot" && <AssistantSettingsPanel />}
        {languageTab === "staff" && <section className="admin-tile space-y-4 p-4">
          <h2 className="admin-section-title"><Languages />{t("ai_dept_language")}</h2>
          <p className="font-semibold">{LANGS.find(l=>l.code===(db.market?.staffLanguage??"fa"))?.label}</p>
          <p className="text-sm text-muted-foreground">{lang==="tr"?"Yönetici ve personel dili kurulum ayarından gelir. Misafir mesajları bu dile çevrilir; misafirlerin dil seçimleri bağımsızdır.":"زبان مدیر و کارکنان از تنظیمات محل نصب تعیین می‌شود. پیام مهمان به همین زبان ترجمه می‌شود؛ انتخاب زبان مهمان مستقل است."}</p>
        </section>}
      </>}
      {section === "key" && <div className="grid gap-4 lg:grid-cols-2">
        <section className="admin-tile space-y-4 p-4">
          <h2 className="admin-section-title"><KeyRound />Gemini</h2>
          <div className={"flex items-center gap-2 rounded-md px-3 py-2 text-sm " + (settings?.configured ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}><ShieldCheck className="size-4" />{t(settings?.configured ? "ai_configured" : "ai_not_configured")}</div>
          <div className="space-y-2">
            <Label htmlFor="gemini-key">{t("ai_key")}</Label>
            <Input id="gemini-key" type="password" autoComplete="new-password" value={key} onChange={(e) => setKey(e.target.value)} maxLength={4096} dir="ltr" disabled={busy || !settings} />
          </div>
          <Button type="submit" disabled={busy || !settings}>{busy ? <LoaderCircle className="animate-spin" /> : <Save />}{t(busy ? "ai_saving" : "save")}</Button>
        </section>
        <section className="admin-tile space-y-4 p-4">
          <h2 className="admin-section-title"><Sparkles />{t("ai_text_model")} · {t("ai_live_model")}</h2>
          <div className="space-y-2"><Label htmlFor="text-model">{t("ai_text_model")}</Label><select id="text-model" value={textModel ?? ""} onChange={(e) => setTextModel(e.target.value || null)} disabled={busy || !settings?.configured} className={selectClass}><option value="">{t("ai_model_auto")}</option>{settings?.models.filter((m) => m.methods.includes("generateContent")).map((m) => <option key={m.name} value={m.name}>{m.displayName}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="live-model">{t("ai_live_model")}</Label><select id="live-model" value={liveModel ?? ""} onChange={(e) => setLiveModel(e.target.value || null)} disabled={busy || !settings?.configured} className={selectClass}><option value="">{t("ai_model_auto")}</option>{settings?.models.filter((m) => m.methods.includes("bidiGenerateContent") && !/translate|transcribe/.test(m.name)).map((m) => <option key={m.name} value={m.name}>{m.displayName}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="interpreter-model">{t("ai_interpreter_model")}</Label><select id="interpreter-model" value={interpreterModel ?? ""} disabled={busy || !settings?.configured} onChange={(e) => setInterpreterModel(e.target.value || null)} className={selectClass}><option value="">{t("ai_model_auto")}</option>{settings?.models.filter((m) => m.methods.includes("bidiGenerateContent") && /live-translate/.test(m.name)).map((m) => <option key={m.name} value={m.name}>{m.displayName}</option>)}</select></div>
        </section>
      </div>}
      {(error || settings?.blocked) && <p role="alert" className="text-sm text-destructive">{t(error ?? "ai_provider_denied")}</p>}
    </form>
  );
}
