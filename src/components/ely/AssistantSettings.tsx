import { useEffect, useState } from "react";
import { Languages, Save, Search, LoaderCircle, CheckCheck, Square, X, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { CONVERSATION_LANGUAGES, FLAG_COUNTRIES, assistantSettings, rotatingFlags, setAllFlagVisibility, setFlagVisibility, matchesCountrySearch } from "@/lib/assistant-settings";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CountryFlag } from "./CountryFlag";

export function AssistantSettingsPanel() {
  const { db, saveAssistantSettings } = useStore(); const { lang, t } = useLang();
  const [settings, setSettings] = useState(() => assistantSettings(db.assistant));
  const [search, setSearch] = useState(""); const [picking, setPicking] = useState<string | null>(null); const [pickSearch, setPickSearch] = useState(""); const [busy, setBusy] = useState(false); const [dirty, setDirty] = useState(false);
  const signature = JSON.stringify(db.assistant);
  useEffect(() => { if (!dirty) setSettings(assistantSettings(db.assistant)); }, [signature, dirty]);
  const save = async () => {
    if (busy || !settings.languages.length) return;
    setBusy(true);
    try { await saveAssistantSettings(settings); setDirty(false); toast.success(t("ai_saved")); }
    catch { toast.error(t("menu_save_error")); } finally { setBusy(false); }
  };
  const regions = new Intl.DisplayNames([lang], { type: "region" });
  const filtered = CONVERSATION_LANGUAGES.filter((l) => matchesCountrySearch(settings.flags[l.code] ?? l.country, search, lang));
  const shown = rotatingFlags(settings).length;
  return <section className="admin-tile space-y-4 p-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="admin-section-title min-w-0"><Languages /><span className="truncate">{t("assistant_country_flags")}</span><span className="admin-count">{shown} / {CONVERSATION_LANGUAGES.length}</span></h2><Button type="button" onClick={() => void save()} disabled={busy || !dirty || !settings.languages.length}>{busy ? <LoaderCircle className="animate-spin" /> : <Save />}{t("save")}</Button></div>
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-40 flex-1 sm:max-w-sm"><Search className="absolute start-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label={t("assistant_find_country")} placeholder={t("assistant_find_country")} value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 ps-9 pe-9" />{search && <Button size="icon" variant="ghost" className="absolute end-0 top-0 size-9" aria-label={t("assistant_clear_search")} onClick={() => setSearch("")}><X className="size-4" /></Button>}</div>
      <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => { setSettings((s) => setAllFlagVisibility(s, true)); setDirty(true); }}><CheckCheck />{t("assistant_all_flags")}</Button>
      <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => { setSettings((s) => setAllFlagVisibility(s, false)); setDirty(true); }}><Square />{t("assistant_hide_flags")}</Button>
    </div>
    <div className="grid max-h-[30rem] grid-cols-2 gap-2 overflow-y-auto pe-1 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
      {filtered.map((l) => {
        const selected = !settings.hiddenFlags?.includes(l.code);
        const country = settings.flags[l.code] ?? l.country;
        return <div key={l.code} className={"flex min-w-0 items-center gap-2 rounded-md border px-2 py-1.5 transition-colors " + (selected ? "border-primary/50 bg-primary/10" : "border-border opacity-60")}>
          <Checkbox id={`assistant-flag-${l.code}`} aria-label={`${t("assistant_show_belly")} · ${regions.of(country)} · ${l.code}`} checked={selected} disabled={busy} onCheckedChange={(value) => { setSettings((s) => setFlagVisibility(s, l.code, value === true)); setDirty(true); }} />
          <label htmlFor={`assistant-flag-${l.code}`} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"><CountryFlag country={country} className="w-7 shrink-0" /><span className="min-w-0 truncate text-sm">{regions.of(country)}</span></label>
          <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" disabled={busy} title={t("assistant_flag")} aria-label={`${t("assistant_flag")} · ${regions.of(country)} · ${l.code}`} onClick={() => { setPicking(l.code); setPickSearch(""); }}><Pencil className="size-3.5" /></Button>
        </div>;
      })}
    </div>
    <Dialog open={picking !== null} onOpenChange={(o) => !o && setPicking(null)}>
      <DialogContent className="max-h-[85dvh] overflow-hidden sm:max-w-lg">
        <DialogTitle>{t("assistant_flag")}</DialogTitle><DialogDescription className="sr-only">{t("assistant_find_country")}</DialogDescription>
        <Input autoFocus placeholder={t("assistant_find_country")} aria-label={t("assistant_find_country")} value={pickSearch} onChange={(e) => setPickSearch(e.target.value)} />
        <div className="grid max-h-[55dvh] grid-cols-2 gap-1 overflow-y-auto">{picking && FLAG_COUNTRIES.filter((c) => matchesCountrySearch(c, pickSearch, lang)).map((c) => <button key={c} type="button" onClick={() => { const code = picking; setSettings((s) => ({ ...s, flags: { ...s.flags, [code]: c } })); setDirty(true); setPicking(null); }} className="flex min-w-0 items-center gap-2 rounded-md px-2 py-2 text-start text-sm hover:bg-muted"><CountryFlag country={c} className="w-7 shrink-0" /><span className="truncate">{regions.of(c)}</span></button>)}</div>
      </DialogContent>
    </Dialog>
    {!filtered.length && <p role="status" className="py-6 text-center text-sm text-muted-foreground">{t("assistant_no_countries")}</p>}
    {!settings.languages.length && <p role="alert" className="text-sm text-destructive">{t("assistant_language_required")}</p>}
  </section>;
}