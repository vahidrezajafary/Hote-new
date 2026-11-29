import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { CONVERSATION_LANGUAGES, assistantSettings, rotatingFlags, FLAG_ROTATION_MS } from "@/lib/assistant-settings";
import { CountryFlag } from "./CountryFlag";

export function AssistantLanguages({ compact = false, activeLanguage }: { compact?: boolean; activeLanguage?: string | undefined }) {
  const { db } = useStore(); const { lang } = useLang(); const [index, setIndex] = useState(0);
  const settings = assistantSettings(db.assistant);
  const visible = rotatingFlags(settings);
  const signature = visible.map((l) => l.code).join(",");
  useEffect(() => {
    setIndex(0);
    if (activeLanguage) return;
    const timer = setInterval(() => setIndex((i) => i + 1), FLAG_ROTATION_MS);
    return () => clearInterval(timer);
  }, [signature, activeLanguage]);
  if (!visible.length && !activeLanguage) return null;
  const code = activeLanguage ?? visible[index % visible.length]?.code ?? "fa";
  const country = settings.flags[code] ?? CONVERSATION_LANGUAGES.find((l) => l.code === code)?.country ?? "IR";
  const regions = new Intl.DisplayNames([lang], { type: "region" });
  if (compact) return <span className="assistant-language-badge" title={regions.of(country)}><CountryFlag key={`${code}-${country}`} country={country} label={regions.of(country) ?? country} className="assistant-flag-enter" /></span>;
  if (activeLanguage) return <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground"><CountryFlag country={country} className="w-6" />{regions.of(country)}</div>;
  return <div className="flex flex-wrap justify-center gap-2">
    {visible.slice(0, 6).map((l) => { const c = settings.flags[l.code] ?? l.country; return <span key={l.code} title={regions.of(c)} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><CountryFlag country={c} className="w-6" />{regions.of(c)}</span>; })}
    {visible.length > 6 && <span className="self-center text-xs text-muted-foreground">+{visible.length - 6}</span>}
  </div>;
}