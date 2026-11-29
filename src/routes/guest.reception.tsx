import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Check, AlarmClock, BedDouble, CalendarPlus, Car, Clock, GlassWater, Shirt, Sparkles, Thermometer, Wifi, ConciergeBell } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { RECEPTION_PRESETS } from "@/lib/seed";
import { BackLink } from "@/components/ely/panel";
import { cn } from "@/lib/utils";
import { MenuOrder } from "@/components/ely/MenuOrder";

export const Route = createFileRoute("/guest/reception")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Reception", "Contact reception and the multilingual hotel concierge.", loaderData?.name), component: Reception });

const requestIcons = { towels: Shirt, cleaning: Sparkles, taxi: Car, wakeup: AlarmClock, extend: CalendarPlus, ac: Thermometer, wifi: Wifi, pillow: BedDouble, checkout: Clock, water: GlassWater };

function Reception() {
  const { t, tl, lang } = useLang(); const { db, createOrder } = useStore(); const { user } = useAuth(); const nav = useNavigate();
  const [saving,setSaving] = useState(false);
  const [sel, setSel] = useState<string[]>([]); const [note, setNote] = useState("");
  const send = async () => {
    if (!user) { nav({ to: "/login" }); return; }
    if (user.role !== "guest" || saving || (!sel.length && !note.trim())) return;
    setSaving(true);
    try { await createOrder({guestId:user.id,lang,deptId:"d-recp",items:[],presets:sel,note:note.trim()}); toast.success(t("order_sent")); nav({to:"/guest/requests"}); }
    catch { toast.error(t("menu_save_error")); } finally { setSaving(false); }
  };
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to="/guest" label={t("nav_home")} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">{tl(db.depts.find((d) => d.id === "d-recp")?.name)}</h1>
      <h2 className="mt-7 text-base font-semibold">{t("reception_pick")}</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Object.entries(RECEPTION_PRESETS).map(([k, v]) => { const on = sel.includes(k); const Icon = requestIcons[k as keyof typeof requestIcons] ?? ConciergeBell; return (
          <button key={k} onClick={() => setSel((s) => on ? s.filter((x) => x !== k) : [...s, k])} aria-pressed={on}
            className={cn("relative flex min-h-28 flex-col items-start gap-3 rounded-2xl border p-4 pe-7 text-start text-sm font-medium transition-colors", on ? "border-primary bg-primary/10 ring-1 ring-primary/15" : "border-border bg-card hover:border-primary/40")}>
            <Icon className="h-5 w-5 text-primary" />{on && <Check className="absolute end-3 top-3 h-4 w-4 text-primary" />}{tl(v)}
          </button>
        ); })}
      </div>
      <h2 className="mt-7 text-base font-semibold">{t("free_msg")}</h2>
      <textarea aria-label={t("free_msg")} value={note} onChange={(e) => setNote(e.target.value)} rows={4} placeholder={t("chat_ph")} className="mt-3 w-full rounded-2xl border border-input bg-card p-4 outline-none focus:border-primary" />
      <button onClick={send} disabled={saving || (!sel.length && !note.trim())} className="mt-4 w-full rounded-2xl bg-primary py-4 font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-[1.01] disabled:opacity-40">{t(saving ? "menu_saving" : "send_request")}</button>
      {db.menu.some((m) => m.deptId === "d-recp") && <div className="mt-10"><MenuOrder deptId="d-recp" /></div>}
    </div>
  );
}
