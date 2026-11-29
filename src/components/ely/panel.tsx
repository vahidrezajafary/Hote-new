import { apiTicketTranslation } from "@/lib/api.functions";
import { useMoney } from "@/lib/money";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LogOut, KeyRound, Send, Languages } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLang, type TKey } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { ALL_PRESETS, type Role, type Status, type Ticket } from "@/lib/seed";
import { addMessage, ticketTotal, timeAgo } from "@/lib/tickets";
import { useHotel } from "@/lib/use-hotel";
import { Logo } from "./Logo";
import { LangSwitch } from "./LangSwitch";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { TranslatedMessage } from "@/lib/translation";
import { ExperienceThemeButton } from "./GlassExperience";

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, ready } = useAuth();
  const nav = useNavigate();
  useEffect(() => { if (ready && (!user || !roles.includes(user.role))) nav({ to: "/login", replace: true }); else if(ready && user?.mustChangePassword) nav({to:"/change-password",replace:true}); }, [ready, user, roles, nav]);
  if (!ready || !user || user.mustChangePassword || !roles.includes(user.role)) return <div className="grid min-h-screen place-items-center bg-background"><div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  return <>{children}</>;
}

export function PanelTop({ subtitle, right }: { subtitle?: string; right?: ReactNode }) {
  const hotel = useHotel();
  const { user, logout } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4">
          <Logo />
          {subtitle && <span className="hidden rounded-full border border-primary/30 px-3 py-1 text-xs text-primary sm:inline">{subtitle}</span>}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {right}
          <ExperienceThemeButton />
          <LangSwitch />
          <div className="hidden text-end md:block">
            <div className="text-sm font-medium">{user?.name}</div>
            <div className="text-xs text-muted-foreground">{hotel.hotelName}</div>
          </div>
          {user && !user.managedStay && <button onClick={()=>nav({to:"/change-password"})} title={t("change_password")} className="flex h-10 max-w-40 items-center gap-2 rounded-full border border-border px-3 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary"><KeyRound className="h-4 w-4 shrink-0"/><span className="truncate">{user.name}</span></button>}
          {user && <button onClick={async () => { await logout(); nav({ to: "/login", replace: true }); }} title={t("nav_logout")} className="grid h-10 w-10 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-destructive hover:text-destructive">
            <LogOut className="h-4 w-4 rtl:rotate-180" />
          </button>}
        </div>
      </div>
    </header>
  );
}

const ST: Record<Status, { k: TKey; cls: string }> = {
  new: { k: "st_new", cls: "bg-warning/15 text-warning border-warning/30" },
  progress: { k: "st_progress", cls: "bg-info/15 text-info border-info/30" },
  done: { k: "st_done", cls: "bg-success/15 text-success border-success/30" },
  cancelled: { k: "st_cancelled", cls: "bg-destructive/15 text-destructive border-destructive/30" },
};
export function StatusBadge({ s }: { s: Status }) {
  const { t } = useLang();
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold", ST[s].cls)}><span className="h-1.5 w-1.5 rounded-full bg-current" />{t(ST[s].k)}</span>;
}

export function StatusTrack({ s }: { s: Status }) {
  const { t } = useLang();
  const steps: Status[] = ["new", "progress", "done"];
  const idx = s === "cancelled" ? -1 : steps.indexOf(s);
  return (
    <div className="flex items-center gap-2">
      {steps.map((st, i) => (
        <div key={st} className="flex flex-1 items-center gap-2">
          <div className={cn("h-1.5 flex-1 rounded-full transition-all duration-700", i <= idx ? "bg-gold" : "bg-muted")} />
          <span className={cn("text-[11px] whitespace-nowrap", i <= idx ? "text-primary" : "text-muted-foreground")}>{t(ST[st].k)}</span>
        </div>
      ))}
    </div>
  );
}

/** Ticket contents rendered in the viewer's language. */
export function TicketBody({ tk }: { tk: Ticket }) {
  const { db } = useStore();
  const { tl, t } = useLang();
  const total = ticketTotal(db, tk); const money = useMoney();
  return (
    <div className="space-y-2">
      <div className="border-b border-border pb-2 text-xs text-muted-foreground">{tk.createdBy ? `${t("order_created_by")}: ${tk.createdBy.name} · ${t(tk.createdBy.role === "admin" ? "role_admin" : tk.createdBy.role === "department_manager" ? "role_department_manager" : tk.createdBy.role === "staff" ? "role_staff" : "role_guest")}` : t("order_creator_unknown")}</div>
      {tk.delivery && <p className="font-semibold">{t("delivery_location")} · {[t(`delivery_${tk.delivery.location}`), tk.delivery.location === "other" ? tk.delivery.room : tk.delivery.location === "room" ? tk.serviceLocation : undefined].filter(Boolean).join(" · ")}</p>}
      {tk.items.map((i) => { const m = db.menu.find((x) => x.id === i.itemId); return (
        <div key={i.itemId} className="flex justify-between gap-3 text-sm"><span><span className="text-primary">{i.qty}×</span> {tl(i.name ?? m?.name)}</span><span className="text-muted-foreground">{money((i.unitPrice ?? m?.price ?? 0) * i.qty)}</span></div>
      ); })}
      {tk.presets.map((p) => <div key={p} className="text-sm">• {tl(ALL_PRESETS[p as keyof typeof ALL_PRESETS])}</div>)}
      {tk.pickup && <div className="text-sm text-muted-foreground">{t("pickup_time")}: <span dir="ltr">{tk.pickup}</span></div>}
      {tk.note && <NoteBox tk={tk} />}
      {total > 0 && <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold"><span>{t("total")}</span><span className="text-primary">{money(total)}</span></div>}
    </div>
  );
}

export function TicketText({tk,message}:{tk:Ticket;message?:TranslatedMessage}) {
  const {me,token}=useStore();
  const {lang,t}=useLang();
  const original=message?.text ?? tk.note ?? "";
  const source=message?.lang ?? tk.guestLang;
  const stored=message ? message.target===lang && message.translated : tk.noteTarget===lang && tk.noteTranslated;
  const target=lang;
  const key=JSON.stringify([tk.id,message?.id,original,lang]);
  const [translated,setTranslated]=useState({key:"",text:""});
  const [failedKey,setFailedKey]=useState("");
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!me || !token || !original || lang===source || stored || !target)return;
    let active=true;
    apiTicketTranslation({data:{token,ticketId:tk.id,...(message?{messageId:message.id}:{}),lang:target}}).then(text=>{if(active){setTranslated({key,text});setFailedKey("");}}).catch(()=>{if(active)setFailedKey(key);});
    return ()=>{active=false;};
  },[key,token,me?.id,me?.role,stored,source,target,retry]);
  return <>{source===lang?original:stored || (translated.key===key && translated.text) || original}{failedKey===key && <button type="button" className="ms-2 text-xs underline" onClick={e=>{e.stopPropagation();setFailedKey("");setRetry(n=>n+1);}}>{t("retry")}</button>}</>;
}

function NoteBox({ tk }: { tk: Ticket }) {
  const { user } = useAuth(); const { t } = useLang();
  const showTranslated = user?.role !== "guest" && tk.noteTranslated && tk.noteTranslated !== tk.note;
  return (
    <div className="rounded-xl bg-muted/60 p-3 text-sm">
      <p className="italic">“<TicketText tk={tk}/>”</p>
      {showTranslated && <details className="mt-2 text-xs opacity-75"><summary className="flex cursor-pointer items-center gap-1"><Languages className="h-3 w-3" />{t("translated_from")}</summary><p className="mt-1" dir="auto">{tk.note}</p></details>}
    </div>
  );
}

export function ChatThread({ tk, presets, presetPrefix }: { tk: Ticket; presets: Record<string, { en: string; ar: string; fa: string }>; presetPrefix: string }) {
  const { db, sendMessage } = useStore();
  const { user } = useAuth();
  const { t, tl, lang } = useLang();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TKey | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [tk.messages.length]);
  if (!user) return null;
  const send = async (txt: string, preset?: string) => {
    if (!txt.trim() || busy) return;
    setBusy(true); setError(null);
    try {
      const result = await sendMessage(tk.id, txt.trim(), lang, preset);
      setText("");
      if (result.error) setError(`ai_${result.error}` as TKey);
    } catch { setError("ai_translation_failed"); }
    finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="max-h-80 space-y-3 overflow-y-auto pe-1">
        {tk.messages.map((m) => {
          const mine = m.from === user.id;
          const sender = db.users.find((u) => u.id === m.from);
          const p = m.preset ? ALL_PRESETS[m.preset as keyof typeof ALL_PRESETS] : undefined;
          const translated = "state" in m ? m as TranslatedMessage : null;
          const shown = p ? tl(p) : (translated?.corrected ?? m.text);
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-2xl px-4 py-2.5 text-sm animate-fade-up", mine ? "rounded-ee-sm bg-gold text-primary-foreground" : "rounded-es-sm bg-secondary")}>
                {!mine && <div className="mb-0.5 text-[11px] opacity-70">{sender?.name}</div>}
                <div>{!p && translated && (!mine || m.lang !== lang) ? <TicketText tk={tk} message={translated}/> : shown}</div>
                {translated?.state === "pending" && <div className="mt-1 text-xs opacity-70">{t("ai_pending")}</div>}
                {translated?.state === "failed" && (user.role === "guest" || mine) && !(p?.[translated.target]) && <div className="mt-1 text-xs text-destructive">{t(`ai_${translated.error ?? "translation_failed"}` as TKey)}</div>}
                {!mine && translated?.translated && translated.target !== translated.lang && <details className="mt-2 text-xs opacity-75"><summary className="cursor-pointer">{t("translated_from")}</summary><p className="mt-1" dir="auto">{translated.corrected ?? m.text}</p></details>}
                {mine && translated?.corrected && <details className="mt-2 text-xs opacity-75"><summary className="cursor-pointer">✓ {t("spell_fixed")}</summary><p className="mt-1 line-through" dir="auto">{m.text}</p></details>}
                {(p && m.lang !== lang) && <div className="mt-1 flex items-center gap-1 text-[10px] opacity-60"><Languages className="h-3 w-3" />{t("translated_from")}: {m.text}</div>}
                {(!p && m.lang !== lang) && <div className="mt-1 text-[10px] uppercase opacity-60">{m.lang}</div>}
                <div className="mt-1 text-[10px] opacity-50">{timeAgo(m.at, lang)}</div>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(presets).map(([k, v]) => (
          <Button variant="outline" size="sm" key={k} disabled={busy} onClick={() => void send(tl(v), presetPrefix + k)}>{tl(v)}</Button>
        ))}
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{t(error)}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} disabled={busy} placeholder={t("chat_ph")} className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background/60 px-4 text-sm outline-none focus:border-primary" />
        <Button type="submit" size="icon" className="h-11 w-11" disabled={busy || !text.trim()} aria-label={t("send")}><Send className="h-4 w-4 rtl:rotate-180" /></Button>
      </form>
    </div>
  );
}

export function BackLink({ to, label }: { to: "/guest"; label: string }) {
  return <Link to={to} className="text-sm text-muted-foreground hover:text-primary">← {label}</Link>;
}
