import { Check, ChevronDown } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { languageSettings } from "@/lib/language-settings";
import { LANGS, useLang, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CountryFlag } from "./CountryFlag";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang, t } = useLang();
  const { db, me, ready } = useStore();
  const operational = !!me && me.role !== "guest";
  const [query, setQuery] = useState("");
  const allowed: Lang[] = me?.role === "admin" ? ["fa", "tr"] : operational ? ["fa", "tr", "en"] : languageSettings(db.languages).site;
  const preferenceKey = `ely_admin_lang_${me?.id ?? ""}`;
  const staffLanguage = db.market?.staffLanguage ?? "fa";
  useEffect(() => {
    if (!ready) return;
    if (operational) {
      let preferred: string | null = null;
      try { if (operational) preferred = localStorage.getItem(preferenceKey); } catch { /* browser storage unavailable */ }
      const target = allowed.find(code => code === preferred) ?? allowed.find(code => code === staffLanguage) ?? "fa";
      if(lang !== target) setLang(target);
    }
    else if (me?.role === "guest") {
      const saved=localStorage.getItem(`ely_guest_lang_${me.id}`);
      const target=allowed.find(code=>code===saved) ?? allowed.find(code=>code===me.lang) ?? allowed[0];
      if(target && target!==lang)setLang(target);
    } else { const first=allowed[0]; if(first && !allowed.includes(lang))setLang(first); }
  }, [ready, me?.id, me?.lang, operational, preferenceKey, staffLanguage, lang, allowed.join(","), setLang]);
  const choose = (next: Lang) => {
    if (operational) { try { localStorage.setItem(preferenceKey, next); } catch { /* browser storage unavailable */ } }
    if(me?.role === "guest") { try { localStorage.setItem(`ely_guest_lang_${me.id}`,next); } catch { /* storage unavailable */ } }
    setLang(next);
  };

  const cur = LANGS.find((l) => l.code === lang) ?? { country: "GB", label: "English", short: "EN" };
  const names = useMemo(() => new Intl.DisplayNames([lang,"en"],{type:"language"}),[lang]);
  const englishNames = useMemo(() => new Intl.DisplayNames(["en"],{type:"language"}),[]);
  return (
    <DropdownMenu onOpenChange={() => setQuery("")}>
      <DropdownMenuTrigger aria-label={t("language")} data-language-switch className={cn("flex h-10 items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 text-xs font-semibold backdrop-blur transition hover:border-primary", className)}>
        <CountryFlag country={cur.country} label={cur.label} className="h-4 w-6 rounded-sm" />
        <span>{cur.short}</span><ChevronDown className="h-3.5 w-3.5 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="grid max-h-[70vh] w-[min(92vw,380px)] grid-cols-2 gap-1 overflow-y-auto p-2">
        {!operational && <input type="search" aria-label={t("language_search")} placeholder={t("language_search")} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key.length === 1 || e.key === "Home" || e.key === "End") e.stopPropagation(); }} className="sticky top-0 z-10 col-span-2 rounded-lg border bg-background px-3 py-2" />}
        {LANGS.filter(l => allowed.includes(l.code) && [l.label,l.code,names.of(l.code),englishNames.of(l.code)].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map((l) => (
          <DropdownMenuItem key={l.code} lang={l.code} onSelect={() => choose(l.code)} className={cn("flex items-center gap-2 rounded-lg px-2 py-2", lang === l.code && "bg-accent")}>
            <CountryFlag country={l.country} label={l.label} className="h-4 w-6 shrink-0 rounded-sm" />
            <span className="truncate text-sm" dir={l.rtl ? "rtl" : "ltr"}>{l.label}</span>
            {lang === l.code && <Check className="ms-auto h-4 w-4 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
