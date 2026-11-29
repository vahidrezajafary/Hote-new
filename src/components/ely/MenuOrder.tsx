import { DETAILS, type ItemDetails } from "@/lib/details";
import { useNavigate } from "@tanstack/react-router";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Minus, Plus, ShoppingBag, Sparkles, ChevronUp, Maximize2, Search, X, ChefHat, Coffee, Shirt, ConciergeBell, Sofa, Waves, Presentation } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useMoney } from "@/lib/money";
import { BackLink } from "./panel";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import type { MenuItem } from "@/lib/seed";
import { menuGroupOf, normalizeFoodSearch } from "@/lib/food-library";
import { guestGroupLabel } from "@/lib/guest-menu-groups";

type Props = { deptId: string; groups?: { cat: MenuItem["cat"]; label: string }[]; pickup?: boolean; timeLabel?: string; timeType?: "time" | "datetime-local"; info?: string };

export const NEXT_KEY = "ely_next"; const OPEN_KEY = "ely_open_cart";

function Qty({ q, onInc, onDec, addLabel, big }: { q: number; onInc: () => void; onDec: () => void; addLabel: string; big?: boolean }) {
  const { t, lang } = useLang();
  if (!q) return <button onClick={onInc} className={cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90", big && "px-7 py-3")}><Plus className="h-4 w-4" />{addLabel}</button>;
  return <div className="inline-flex items-center rounded-xl border border-border bg-background p-0.5">
    <button aria-label={t("qty_down")} onClick={onDec} className="grid h-11 w-11 place-items-center rounded-lg text-foreground hover:bg-secondary"><Minus className="h-4 w-4" /></button>
    <span className="min-w-7 text-center text-sm font-semibold tabular-nums">{new Intl.NumberFormat(lang).format(q)}</span>
    <button aria-label={t("qty_up")} disabled={q >= 20} onClick={onInc} className="grid h-11 w-11 place-items-center rounded-lg text-primary hover:bg-primary/10 disabled:opacity-35"><Plus className="h-4 w-4" /></button>
  </div>;
}

const Card = memo(function Card({ m, q, name, desc, addLabel, priceLabel, onInc, onDec, onOpen, compact }: { compact?: boolean; m: MenuItem; q: number; name: string; desc: string; addLabel: string; priceLabel: string; onInc: (id: string) => void; onDec: (id: string) => void; onOpen: (m: MenuItem) => void }) {
  if (compact) return <article className={cn("menu-item-surface flex flex-col rounded-2xl border bg-card p-5", q ? "border-primary" : "border-border")}>
    <div className="flex items-start gap-4">
      {m.image ? <img src={m.image} alt="" loading="lazy" decoding="async" className="h-20 w-20 shrink-0 rounded-xl object-cover" /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Sparkles className="h-6 w-6" /></span>}
      <div className="min-w-0"><h3 className="break-words font-semibold leading-relaxed">{name}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p></div>
    </div>
    <div className="mt-5 flex items-center justify-between gap-3"><span className="text-sm font-semibold text-primary">{m.price > 0 ? priceLabel : ""}</span><Qty q={q} onInc={() => onInc(m.id)} onDec={() => onDec(m.id)} addLabel={addLabel} /></div>
  </article>;
  return <article className={cn("menu-item-surface group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm", q ? "border-primary ring-1 ring-primary/15" : "border-border")}>
    <button onClick={() => onOpen(m)} className="relative block aspect-[16/10] overflow-hidden bg-secondary text-start" aria-label={name}>
      {m.image ? <img src={m.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" /> : <span className="grid h-full place-items-center text-primary/50"><Sparkles className="h-10 w-10" /></span>}
      <span className="absolute end-3 bottom-3 grid h-8 w-8 place-items-center rounded-lg bg-background text-foreground shadow-sm"><Maximize2 className="h-4 w-4" /></span>
      {q > 0 && <span className="absolute start-3 top-3 grid h-8 min-w-8 place-items-center rounded-lg bg-primary px-2 text-sm font-bold text-primary-foreground">{q}×</span>}
    </button>
    <div className="flex flex-1 flex-col p-4 sm:p-5">
      <button onClick={() => onOpen(m)} className="text-start"><h3 className="break-words text-base font-semibold leading-relaxed">{name}</h3></button>
      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <span className="text-base font-semibold tabular-nums text-foreground">{priceLabel}</span>
        <Qty q={q} onInc={() => onInc(m.id)} onDec={() => onDec(m.id)} addLabel={addLabel} />
      </div>
    </div>
  </article>;
});

function ItemInfo({ d }: { d: ItemDetails }) {
  const { t, tl, lang } = useLang();
  const num = (n: number) => new Intl.NumberFormat(lang).format(n);
  return (
    <div className="mt-4 space-y-3 text-sm">
      <p className="leading-relaxed text-foreground/90">{tl(d.about)}</p>
      <div className="rounded-xl bg-secondary/50 p-3"><div className="mb-1 text-xs font-semibold text-primary">{t("contents")}</div><div className="text-muted-foreground">{tl(d.contents)}</div></div>
      <div className="flex flex-wrap gap-2 text-xs">
        {d.mins && <span className="rounded-full border border-border px-3 py-1 text-muted-foreground">{num(d.mins)} {t("minutes")}</span>}
      </div>
    </div>
  );
}

function Lightbox({ m, q, onSet, onClose }: { m: MenuItem; q: number; onSet: (id: string, n: number) => void; onClose: () => void }) {
  const { t, tl, lang } = useLang(); const money = useMoney();
  const [n, setN] = useState(Math.max(1, q));
  const confirm = () => { onSet(m.id, n); toast.success(t("added_toast"), { description: `${n}× ${tl(m.name)}` }); onClose(); };
  return (
    <div className="grid h-full grid-rows-[minmax(0,2fr)_minmax(0,3fr)] md:grid-cols-[1fr_1fr] md:grid-rows-1">
      {/* Photo: fully visible, never covered */}
      <div className="relative min-h-0 overflow-hidden bg-secondary">
        {m.image && <img src={m.image} alt={tl(m.name)} className="absolute inset-0 h-full w-full object-contain" />}
        <button onClick={onClose} aria-label={t("cart_close")} className="absolute end-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-background/60 backdrop-blur-xl transition-colors hover:bg-background/90 md:hidden"><X className="h-5 w-5" /></button>
      </div>
      {/* Text panel beside the photo */}
      <div className="relative flex min-h-0 flex-col border-t border-border/40 bg-background md:border-s md:border-t-0">
        <button onClick={onClose} aria-label={t("cart_close")} className="absolute end-4 top-4 z-10 hidden h-10 w-10 place-items-center rounded-full bg-secondary/70 transition-colors hover:bg-secondary md:grid"><X className="h-5 w-5" /></button>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <DialogTitle className="text-2xl font-semibold pe-10 sm:text-3xl">{tl(m.name)}</DialogTitle>
          <DialogDescription className="mt-1 text-muted-foreground">{tl(m.desc)}</DialogDescription>
          <div className="mt-2 text-2xl font-semibold text-primary">{money(m.price)}</div>
          {(m.details ?? DETAILS[m.id]) && <ItemInfo d={(m.details ?? DETAILS[m.id])!} />}
        </div>
        <div className="shrink-0 border-t border-border/40 p-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-full bg-secondary/80 p-1.5">
              <button aria-label={t("qty_down")} onClick={() => setN((x) => Math.max(1, x - 1))} disabled={n <= 1} className="grid h-11 w-11 place-items-center rounded-full hover:bg-muted active:scale-90 disabled:opacity-40"><Minus className="h-4 w-4" /></button>
              <span className="w-8 text-center text-lg font-semibold tabular-nums">{new Intl.NumberFormat(lang).format(n)}</span>
              <button aria-label={t("qty_up")} disabled={n >= 20} onClick={() => setN((x) => Math.min(20, x + 1))} className="grid h-11 w-11 place-items-center rounded-full bg-secondary ring-1 ring-primary/50 hover:bg-muted active:scale-90"><Plus className="h-4 w-4" /></button>
            </div>
            <button onClick={confirm} className="flex flex-1 items-center justify-between gap-3 rounded-full bg-primary px-6 py-3.5 font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]">
              <span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5" />{q ? t("update_order") : t("add_to_order")}</span>
              <span>{money(m.price * n)}</span>
            </button>
            {q > 0 && <button onClick={() => { onSet(m.id, 0); onClose(); }} className="rounded-full px-4 py-3 text-sm text-muted-foreground hover:text-destructive">{t("remove_item")}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}


export function MenuOrder(props:Props){
 const {user,ready}=useAuth();
 if(!ready)return null;
 return <MenuOrderContent key={JSON.stringify([user?.id,props.deptId])} {...props}/>;
}
function MenuOrderContent({ deptId, groups, pickup, timeLabel, timeType = "time", info }: Props) {
  const { db, createOrder } = useStore(); const { user } = useAuth(); const { t, tl, lang } = useLang(); const nav = useNavigate(); const money = useMoney();
  const key=`ely_cart_v2_${user?.id||"anonymous"}_${deptId}`;
  const [delivery,setDelivery]=useState("room"),[otherRoom,setOtherRoom]=useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [category, query, deptId]);
  useEffect(() => { setCategory(null); setQuery(""); }, [deptId]);
  const [saving, setSaving] = useState(false);
  const [cart, setCartRaw] = useState<Record<string, number>>({});
  const setCart = useCallback((u: Record<string, number> | ((c: Record<string, number>) => Record<string, number>)) => setCartRaw((c) => {
    const r = typeof u === "function" ? u(c) : u;
    try { if (Object.keys(r).length) sessionStorage.setItem(key, JSON.stringify(r)); else sessionStorage.removeItem(key); } catch {}
    return r;
  }), [key]);
  // Keep the guest's picks across reloads and sign-in.
  useEffect(() => {
    try { localStorage.removeItem("ely_cart_"+deptId);
      const anonymous="ely_cart_v2_anonymous_"+deptId;
      if(user && sessionStorage.getItem(OPEN_KEY)===deptId){
       const previous=sessionStorage.getItem(anonymous);
       if(previous)sessionStorage.setItem(key,previous);
       sessionStorage.removeItem(anonymous);
      }
      const raw = sessionStorage.getItem(key); if (raw) setCartRaw(JSON.parse(raw)); } catch {}
    if (user && sessionStorage.getItem(OPEN_KEY)===deptId) { sessionStorage.removeItem(OPEN_KEY); setSheet(true); }
  }, [deptId]);
  const [note, setNote] = useState(""); const [time, setTime] = useState("");
  const [open, setOpen] = useState<MenuItem | null>(null); const [sheet, setSheet] = useState(false);
  const items = useMemo(() => db.menu.filter((m) => m.deptId === deptId && m.active !== false && !m.removed), [db.menu, deptId]);
  const dept = db.depts.find((d) => d.id === deptId);
  const DepartmentIcon = ({ restaurant: ChefHat, cafe: Coffee, laundry: Shirt, reception: ConciergeBell, lounge: Sofa, spa: Waves, halls: Presentation, housekeeping: Sparkles, custom: ShoppingBag })[dept?.kind ?? "custom"];
  const food=dept?.kind==="restaurant"||dept?.kind==="cafe";
  const service=async(id:string)=>{
   if(!user){sessionStorage.setItem(NEXT_KEY,window.location.pathname);nav({to:"/login"});return;}
   if(saving||user.role!=="guest")return;
   const item=items.find(i=>i.id===id);if(!item)return;
   setSaving(true);
   try{await createOrder({guestId:user.id,lang,deptId,items:[],note:tl(item.name)});toast.success(t("order_sent"));}catch{toast.error(t("menu_save_error"));}finally{setSaving(false);}
  };
  const total = Object.entries(cart).reduce((s, [id, q]) => s + (items.find((m) => m.id === id)?.price ?? 0) * q, 0);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const inc = useCallback((id: string) => setCart((c) => ({ ...c, [id]: Math.min(20,(c[id] ?? 0) + 1) })), [setCart]);
  const setQty = useCallback((id: string, n: number) => setCart((c) => { const r = { ...c }; if (n > 0) r[id] = n; else delete r[id]; return r; }), [setCart]);
  const dec = useCallback((id: string) => setCart((c) => { const n = (c[id] ?? 0) - 1; const r = { ...c }; if (n > 0) r[id] = n; else delete r[id]; return r; }), [setCart]);
  const place = async () => {
    if (!user) { sessionStorage.setItem(NEXT_KEY, window.location.pathname); sessionStorage.setItem(OPEN_KEY, deptId); nav({ to: "/login" }); return; }
    if (user.role !== "guest") { toast.error(t("guest_only")); return; }
    if (!count || saving) return;
    if(Object.keys(cart).some(id=>!items.some(m=>m.id===id))){
      setCart(Object.fromEntries(Object.entries(cart).filter(([id])=>items.some(m=>m.id===id))));
      toast.error(t("cart_changed"));return;
    }
    setSaving(true);
    try { await createOrder({guestId:user.id,lang,deptId,items:Object.entries(cart).map(([itemId,qty])=>({itemId,qty})),note,delivery:food?{location:delivery as "room"|"lobby"|"pool"|"restaurant"|"other",room:delivery==="other"?otherRoom.trim():undefined}:undefined,pickup:pickup?time:undefined});
      toast.success(t("order_sent")); setSheet(false); setCart({}); sessionStorage.removeItem(key); nav({ to: "/guest/requests" });
    } catch { toast.error(t("menu_save_error")); } finally { setSaving(false); }
  };
  const groupKey = (m: MenuItem) => m.menuGroup || (dept?.kind === "restaurant" || dept?.kind === "cafe" || dept?.kind === "lounge" ? menuGroupOf(m) : m.cat || "service");
  const groupLabel = (key: string) => groups?.find(g => g.cat === key)?.label || (["food", "service", "hot", "cold"].includes(key) ? t(key === "food" ? "menu_food" : key === "service" ? "menu_service" : key === "hot" ? "hot" : "cold") : tl({fa:key,en:guestGroupLabel(key,"en")===key?"":guestGroupLabel(key,"en"),ar:guestGroupLabel(key,"ar")===key?"":guestGroupLabel(key,"ar"),tr:guestGroupLabel(key,"tr")===key?"":guestGroupLabel(key,"tr")}) || guestGroupLabel(key, lang));
  const categoryKeys = [...new Set([...(dept?.menuGroups ?? []), ...items.map(groupKey)])].filter(key => items.some(m => groupKey(m) === key));
  const selected = category && categoryKeys.includes(category) ? category : null;
  const needle = normalizeFoodSearch(query);
  const visible = items.filter(m => (!selected || groupKey(m) === selected) && (!needle || normalizeFoodSearch([tl(m.name), tl(m.desc), ...Object.values(m.name), groupLabel(groupKey(m))].join(" ")).includes(needle)));
  const pageCount = Math.max(1, Math.ceil(visible.length / 18));
  const currentPage = Math.min(page, pageCount - 1);
  const ordered = categoryKeys.flatMap(key => visible.filter(m => groupKey(m) === key));
  const pageItems = ordered.slice(currentPage * 18, (currentPage + 1) * 18);
  const sections = categoryKeys.map(key => ({key, label:groupLabel(key), items:pageItems.filter(m => groupKey(m) === key)})).filter(g => g.items.length);

  return (
    <div className={cn("guest-menu", count > 0 && "pb-28")}>
      <div className="guest-menu-heading">
        <BackLink to="/guest" label={t("nav_home")} />
        <div className="mt-4 flex items-center justify-between gap-4">
          <div><div className="mb-2 text-xs font-semibold text-primary">{t(dept?.kind === "housekeeping" ? "menu_service" : "menu")}</div><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{tl(dept?.name)}</h1></div>
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><DepartmentIcon className="h-6 w-6" /></span>
        </div>
        {info && <p className="mt-3 text-sm text-muted-foreground">{info}</p>}
      </div>
      {(dept?.kind!=="housekeeping"||items.length>8||query)&&<div className="guest-menu-browser sticky top-[76px] z-20 bg-background">
        <div className="relative mb-3">
          <Search className="absolute start-4 top-3.5 h-5 w-5 text-muted-foreground" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label={t("guest_menu_search")} placeholder={t("guest_menu_search")} className="h-12 w-full rounded-xl border border-border bg-card ps-12 pe-12 text-sm outline-none focus:ring-2 focus:ring-primary" />
          {query && <button onClick={() => setQuery("")} aria-label={t("assistant_clear_search")} className="absolute end-2 top-1 grid h-10 w-10 place-items-center"><X className="h-4 w-4" /></button>}
        </div>
        <div className="guest-menu-navigation">
          <div className="flex w-full items-center gap-3">
            <select aria-label={t("menu")} value={selected ?? ""} onChange={e => setCategory(e.target.value || null)} className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-sm font-medium sm:max-w-xs">
              <option value="">{t("all")} · {new Intl.NumberFormat(lang).format(items.length)}</option>
              {categoryKeys.map(key => <option key={key} value={key}>{groupLabel(key)} · {new Intl.NumberFormat(lang).format(items.filter(m => groupKey(m) === key).length)}</option>)}
            </select>
            <span className="ms-auto shrink-0 text-sm tabular-nums text-muted-foreground">{new Intl.NumberFormat(lang).format(visible.length)}</span>
          </div>
          {categoryKeys.length > 1 && categoryKeys.length <= 12 && <div className="mt-3 flex w-full gap-2 overflow-x-auto pb-1" role="group" aria-label={t("menu")}>
            <button aria-pressed={!selected} onClick={() => setCategory(null)} className={cn("min-h-10 shrink-0 rounded-full px-4 text-sm font-medium", !selected ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground hover:text-foreground")}>{t("all")}</button>
            {categoryKeys.map(key => <button key={key} aria-pressed={selected === key} onClick={() => setCategory(key)} className={cn("min-h-10 shrink-0 rounded-full px-4 text-sm font-medium", selected === key ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground hover:text-foreground")}>{groupLabel(key)}</button>)}
          </div>}
        </div>
      </div>}
      <div className="guest-menu-results" aria-live="polite">
        {!visible.length && <div className="rounded-2xl border border-dashed border-border p-10 text-center"><Search className="mx-auto mb-4 h-8 w-8 text-muted-foreground" /><p>{items.length ? t("guest_menu_no_results") : t("menu_empty")}</p>{items.length > 0 && <button onClick={() => {setQuery("");setCategory(null);}} className="mt-4 text-primary underline">{t("all")}</button>}</div>}
        {sections.map(g => <section key={g.key} className="mb-8">
          <div className="mb-4 flex items-center gap-3"><h2 className="text-xl font-semibold">{g.label}</h2><span className="h-px flex-1 bg-border" /><span className="text-sm tabular-nums text-muted-foreground">{new Intl.NumberFormat(lang).format(g.items.length)}</span></div>
          <div className={cn("grid gap-4 sm:grid-cols-2 lg:gap-5",dept?.kind!=="housekeeping"&&"xl:grid-cols-3")}>{g.items.map((m) => <Card compact={dept?.kind==="housekeeping"} key={m.id} m={m} q={cart[m.id] ?? 0} name={tl(m.name)} desc={tl(m.desc)} addLabel={dept?.kind==="housekeeping"?t("service_request"):t("add")} priceLabel={money(m.price)} onInc={dept?.kind==="housekeeping"?service:inc} onDec={dec} onOpen={setOpen} />)}</div>
        </section>)}
      </div>

      {pageCount > 1 && <nav aria-label={t("menu")} className="flex items-center justify-center gap-5 border-t border-border p-5" dir="ltr">
        <button aria-label={t("page_back")} disabled={currentPage === 0} onClick={() => {setPage(currentPage - 1);document.querySelector('.guest-menu-browser')?.scrollIntoView({block:'start'});}} className="rounded-xl border px-5 py-2 disabled:opacity-30">←</button>
        <span className="tabular-nums">{new Intl.NumberFormat(lang).format(currentPage + 1)} / {new Intl.NumberFormat(lang).format(pageCount)}</span>
        <button aria-label={t("page_forward")} disabled={currentPage + 1 >= pageCount} onClick={() => {setPage(currentPage + 1);document.querySelector('.guest-menu-browser')?.scrollIntoView({block:'start'});}} className="rounded-xl border px-5 py-2 disabled:opacity-30">→</button>
      </nav>}
      {/* Floating order bar */}
      <div data-guest-cart-visible={count > 0 ? "true" : "false"} className={cn("fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-all duration-200", count ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0")}>
        <button onClick={() => setSheet(true)} className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-sm transition-transform hover:scale-[1.01] active:scale-[0.99]">
          <span className="flex items-center gap-3">
            <span key={count} className="animate-scale-in relative grid h-11 w-11 place-items-center rounded-full bg-background/20"><ShoppingBag className="h-5 w-5" /><span className="absolute -end-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-background px-1.5 text-xs font-bold text-primary">{count}</span></span>
            <span className="font-semibold">{t("view_order")}</span>
          </span>
          <span className="flex items-center gap-2 text-lg font-semibold tabular-nums">{money(total)}<ChevronUp className="h-5 w-5" /></span>
        </button>
      </div>

      {/* Order sheet */}
      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent closeLabel={t("cart_close")} side="bottom" className="mx-auto max-h-[90dvh] max-w-2xl overflow-y-auto rounded-t-3xl border-border bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7">
          <SheetTitle className="flex items-center gap-3 pe-9 text-2xl font-semibold"><ShoppingBag className="h-5 w-5 text-primary" />{t("cart")}</SheetTitle>
          <SheetDescription className="sr-only">{tl(dept?.name)}</SheetDescription>
          <div className="mt-4 divide-y divide-border">
            {!count && <p className="py-4 text-sm text-muted-foreground">{t("empty_cart")}</p>}
            {Object.entries(cart).map(([id, q]) => { const m = items.find((x) => x.id === id); if (!m) return null; return (
              <div key={id} className="flex items-center gap-3 py-3">
                {m.image && <img src={m.image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1"><div className="break-words text-sm font-medium leading-relaxed">{tl(m.name)}</div><div className="text-sm text-primary">{money(m.price * q)}</div></div>
                <Qty q={q} onInc={() => inc(id)} onDec={() => dec(id)} addLabel={t("add")} />
              </div>
            ); })}
          </div>
          {food && <label className="mt-5 block text-sm font-medium">{t("delivery_location")} <select className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-3 text-foreground" value={delivery} onChange={e=>setDelivery(e.target.value)}>{(["room","lobby","pool","restaurant","other"] as const).map(k=><option key={k} value={k}>{t(`delivery_${k}`)}</option>)}</select></label>}
          {food && delivery==="other" && <label className="mt-4 block text-sm font-medium">{t("delivery_room_number")} <input className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-3 text-foreground" value={otherRoom} maxLength={30} onChange={e=>setOtherRoom(e.target.value)}/></label>}
          {pickup && <label className="mt-4 block text-sm text-muted-foreground">{timeLabel ?? t("pickup_time")}<input type={timeType} value={time} onChange={(e) => setTime(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-input bg-background/60 px-3 text-foreground" /></label>}
          <textarea aria-label={t("note_ph")} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("note_ph")} rows={2} className="mt-4 w-full rounded-xl border border-input bg-background/60 p-3 text-sm outline-none focus:border-primary" />
          <div className="mt-4 flex justify-between border-t border-border pt-4 font-semibold"><span>{t("total")}</span><span className="text-xl font-semibold tabular-nums text-primary">{money(total)}</span></div>
          <button disabled={!count || saving || (food && delivery==="other" && !otherRoom.trim())} onClick={place} className="mt-4 w-full rounded-2xl bg-primary py-4 font-semibold text-primary-foreground shadow-sm transition-all hover:scale-[1.01] disabled:opacity-40">{t(saving ? "menu_saving" : "place_order")}</button>
        </SheetContent>
      </Sheet>

      {/* Photo lightbox */}
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent closeLabel={t("cart_close")} className="h-[90dvh] max-w-5xl overflow-hidden rounded-2xl border-border bg-background p-0 [&>button]:hidden">
          {open && <Lightbox key={open.id} m={open} q={cart[open.id] ?? 0} onSet={setQty} onClose={() => setOpen(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
