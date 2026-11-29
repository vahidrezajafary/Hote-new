import { apiDirtyRooms, apiCurrentOccupancy } from "@/lib/accommodation.functions";
import {ReceptionAccessPanel} from "@/components/ely/ReceptionAccessPanel";
import {AccommodationPanel} from "@/components/ely/AccommodationPanel";
import {moduleEnabled} from "@/lib/business";
import { SecureLinkTab } from "@/components/ely/SecureLinkTab";
import { DepartmentsManager } from "@/components/ely/DepartmentsManager";
import { adminText, adminTemplate } from "@/lib/admin-text";
import { useLang as useAdminLocale } from "@/lib/i18n";
import { hotelPageHead } from "@/lib/page-head";
import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode, type CSSProperties } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Coins, BarChart3, Presentation, ClipboardList, Building2, Users, UtensilsCrossed, Trash2, Plus, AlertTriangle, Pencil, Images, LayoutDashboard, Wallet, Hotel, Languages, Sparkles, BellRing, Server, Settings2, ChefHat, Coffee, Shirt, Sofa, Waves, ConciergeBell, Minus, Save, Timer } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { PanelTop, RequireRole } from "@/components/ely/panel";
import { TicketBoard } from "@/components/ely/TicketBoard";
import { AISettingsTab } from "@/components/ely/AISettingsTab";
import { FinancePanel } from "@/components/ely/FinancePanel";
import { AccountManager } from "@/components/ely/AccountManager";
import { MenuManager } from "@/components/ely/MenuManager";
import { HomeSlidesTab } from "@/components/ely/HomeSlidesTab";
import { HotelSettingsTab } from "@/components/ely/HotelSettingsTab";
import { DeploymentTab } from "@/components/ely/DeploymentTab";
import { CurrencyRates } from "@/components/ely/CurrencyRates";
import { PrintersTab } from "@/components/ely/PrintersTab";
import { Printer as PrinterIcon } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useStore, uid } from "@/lib/store";
import { useAlerts } from "@/lib/useAlerts";
import { ticketTotal } from "@/lib/tickets";
import { useMoney, formatMoney } from "@/lib/money";
import type { Dept, DeptKind, Ticket } from "@/lib/seed";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AdminGlassNav, type AdminNavGroup } from "@/components/ely/AdminGlassNav";
import { Sun, Moon, ArrowUpRight, RefreshCw, SlidersHorizontal } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import lobbyBackdrop from "@/assets/admin-sunlit-lobby.jpg";
import { AdminCharts } from "@/components/ely/AdminCharts";

export const Route = createFileRoute("/admin")({
  loader: () => apiHotelIdentity(),
  head: ({ loaderData }) => hotelPageHead("Manager", "Manage departments, users, menus and all hotel requests.", loaderData?.name),
  component: () => <RequireRole roles={["admin"]}><Admin /></RequireRole>,
});

const OPACITY_KEY = "ely_admin_surface_opacity_v2";
const DEPT_ICONS: Record<DeptKind, LucideIcon> = { housekeeping: Building2, restaurant: ChefHat, cafe: Coffee, laundry: Shirt, reception: ConciergeBell, lounge: Sofa, spa: Waves, halls: Presentation, custom: Building2 };
const field = "h-11 rounded-xl border border-input bg-background/60 px-3 text-sm outline-none focus:border-primary";

function Admin() {
 const adminLang = useAdminLocale().lang;

  const { t, tl, lang } = useLang(); const { db, ready, refresh, token, me } = useStore();
  const [dayTheme, setDayTheme] = useState(false);
  const [surfaceOpacity, setSurfaceOpacity] = useState(94);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  useEffect(() => {
    setDayTheme(localStorage.getItem("ely_admin_theme") === "day");
    const saved = Number(localStorage.getItem(OPACITY_KEY) ?? 94);
    if (Number.isFinite(saved)) setSurfaceOpacity(Math.min(100, Math.max(85, saved)));
  }, []);
  const toggleTheme = () => setDayTheme(value => {
    localStorage.setItem("ely_admin_theme", value ? "night" : "day");
    return !value;
  });
  const changeOpacity = (values: number[]) => {
    const value = values[0];
    if (value === undefined) return;
    setSurfaceOpacity(value);
    localStorage.setItem(OPACITY_KEY, String(value));
  };
  const label = (fa: string, ar: string, en: string) => lang === "tr" ? adminText(lang,fa) : lang === "fa" ? fa : lang === "ar" ? ar : en;
  const [tab, setTab] = useState("overview");
  const dashboard = { id: "overview", label: label(adminText(adminLang,"داشبورد"), adminText(adminLang,"لوحة المتابعة"), t("overview")), icon: LayoutDashboard };
  const accounts = { id: "users", label: label(adminText(adminLang,"کاربران و نقش‌ها"), adminText(adminLang,"المستخدمون والأدوار"), t("accounts")), icon: Users };
  const groups: AdminNavGroup[] = [
    { ...dashboard, items: [dashboard] },
    { id: "requests", label: label(adminText(adminLang,"درخواست‌های مهمان"), adminText(adminLang,"طلبات الضيوف"), "Guest requests"), icon: ConciergeBell, items: [
      { id: "orders", label: label(adminText(adminLang,"پیگیری سفارش‌ها"), adminText(adminLang,"متابعة الطلبات"), t("orders")), icon: ClipboardList },
      { id: "halls", label: t("hall_bookings"), icon: Presentation },
      { id: "alerts", label: label(adminText(adminLang,"هشدار تأخیر سفارش"), adminText(adminLang,"تنبيهات تأخر الطلبات"), "Order delay alerts"), icon: BellRing },
    ] },
    { id: "money", label: label(adminText(adminLang,"امور مالی"), adminText(adminLang,"الشؤون المالية"), "Finance"), icon: Wallet, items: [
      { id: "finance", label: label(adminText(adminLang,"صندوق و شیفت‌ها"), adminText(adminLang,"الصندوق والورديات"), t("finance")), icon: Wallet },
      { id: "rates", label: label(adminText(adminLang,"نرخ ارز"), adminText(adminLang,"أسعار الصرف"), t("rates")), icon: Coins },
    ] },
    { id: "services", label: label(adminText(adminLang,"خدمات مجموعه"), adminText(adminLang,"خدمات الفندق"), "Business services"), icon: Building2, items: [
      { id: "depts", label: label(adminText(adminLang,"بخش‌های مجموعه"), adminText(adminLang,"أقسام الفندق"), "Departments"), icon: Building2 },
      { id: "catalog", label: label(adminText(adminLang,"منو و قیمت خدمات"), adminText(adminLang,"القوائم وأسعار الخدمات"), "Menus & prices"), icon: UtensilsCrossed },
    ] },
    { id: "content", label: label(adminText(adminLang,"محتوای سایت"), adminText(adminLang,"محتوى الموقع"), "Website content"), icon: Hotel, items: [
      { id: "hotel", label: label(adminText(adminLang,"مشخصات و تصاویر مجموعه"), adminText(adminLang,"بيانات الفندق وصوره"), "Hotel details & photos"), icon: Hotel },
      { id: "slides", label: label(adminText(adminLang,"اسلایدهای صفحه اصلی"), adminText(adminLang,"شرائح الصفحة الرئيسية"), t("home_slides")), icon: Images },
      { id: "languages", label: label(adminText(adminLang,"زبان‌ها و ترجمه"), adminText(adminLang,"اللغات والترجمة"), "Languages & translation"), icon: Languages },
    ] },
    { ...accounts, items: [accounts] },
    { id: "system", label: label(adminText(adminLang,"تنظیمات فنی"), adminText(adminLang,"الإعدادات التقنية"), "Technical settings"), icon: Settings2, items: [
      { id: "printers", label: label(adminText(adminLang,"چاپگرهای سفارش"), adminText(adminLang,"طابعات الطلبات"), "Order printers"), icon: PrinterIcon },
      { id: "ai", label: label(adminText(adminLang,"اتصال به هوش مصنوعی"), adminText(adminLang,"الاتصال بالذكاء الاصطناعي"), "AI connection"), icon: Sparkles },
      { id: "deployment", label: label(adminText(adminLang,"دامنه و امنیت اتصال"), adminText(adminLang,"النطاق وأمان الاتصال"), "Domain & HTTPS"), icon: Server },
    ] },
  ];
  if(moduleEnabled(db.business,'accommodation'))groups.splice(2,0,{id:'accommodation-group',label:lang==='tr'?'Odalar ve konaklama':'اتاق و اقامت',icon:Hotel,items:[{id:'accommodation',label:lang==='tr'?'Rezervasyon ve oda takvimi':'رزرو و تقویم اتاق‌ها',icon:Hotel},...(moduleEnabled(db.business,'housekeeping')?[{id:'housekeeping',label:lang==='tr'?'Kat hizmetleri':'خانه‌داری اتاق‌ها',icon:Building2}]:[])]});
  if(db.market?.country==='IR'){
   groups.find(g=>g.id==='system')?.items.push({id:'sms-settings',label:'تنظیمات پیامک',icon:BellRing});
   groups.find(g=>g.id==='accommodation-group')?.items.push({id:'guest-access',label:'پذیرش و دسترسی مهمان',icon:Users});
  }
  const inCatalog = tab === "catalog" || tab.startsWith("menu:");
  const menuDept = db.depts.find(d => tab === `menu:${d.id}`) ?? db.depts[0];
  const [ordDept, setOrdDept] = useState<string>("all");
  const openDept = (id: string) => { setOrdDept(id); setTab(id === "d-halls" ? "halls" : "orders"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const late = useLate(db.tickets, (deptId) => (db.rates.alerts?.[deptId] ?? db.rates.alert ?? 10) * 1000);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const lateNew = late.filter((x) => !dismissed.has(x.id));
  const hide = () => setDismissed(new Set([...dismissed, ...late.map((x) => x.id)]));
  const monitorCleaning = ready && me?.role === "admin" && moduleEnabled(db.business,"housekeeping") && moduleEnabled(db.business,"accommodation");
  useEffect(() => {
    if (!monitorCleaning || !token) return;
    const sessionToken=token;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let previous: Set<string> | null = null;
    async function poll() {
      try {
        if(document.visibilityState !== "visible")return;
        const dirty = await apiDirtyRooms({data:{token:sessionToken}});
        if (stopped) return;
        const changed = dirty.filter(room => previous && !previous.has(room.id));
        previous = new Set(dirty.map(room => room.id));
        if (changed.length) toast.warning((lang === "tr" ? "Temizlik bekleyen oda" : lang === "en" ? "Room needs cleaning" : "اتاق نیازمند نظافت") + " · " + changed.map(room => room.number).join("، "), { duration:15000, action:{label: lang === "tr" ? "Göster" : lang === "en" ? "View" : "مشاهده", onClick:() => setTab("housekeeping")} });
      } catch {} finally { if (!stopped) timer=setTimeout(poll,12000); }
    }
    void poll();
    return () => {stopped=true; clearTimeout(timer);};
  },[monitorCleaning,me?.id,lang,token]);
  useAlerts(db.tickets, db.users, ready, { lang, req: t("new_request"), msg: t("new_message") });
  return (
    <div className={cn("admin-glass-page min-h-screen", dayTheme && "admin-day")} style={{ "--surface-opacity": `${surfaceOpacity}%` } as CSSProperties}>
      <img src={lobbyBackdrop} width={1536} height={1024} alt="" className="admin-backdrop" aria-hidden="true" />
      <PanelTop subtitle={t("role_admin")} />
      <div className="admin-workspace mx-auto max-w-[1500px] p-4 sm:p-6">
        <AdminGlassNav groups={groups} active={inCatalog ? "catalog" : tab} onSelect={(id) => { if (id === "orders") setOrdDept("all"); setTab(id); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
        <main className="min-w-0">
          <div className="admin-toolbar mb-3 flex items-center justify-end gap-2">
            <Button variant="outline" size="icon" onClick={() => void refresh()} title={label(adminText(adminLang,"بروزرسانی"), adminText(adminLang,"تحديث"), "Refresh")} aria-label={label(adminText(adminLang,"بروزرسانی"), adminText(adminLang,"تحديث"), "Refresh")}><RefreshCw /></Button>
            <Button variant="outline" size="icon" onClick={toggleTheme} title={label(adminText(adminLang,"تغییر حالت روز و شب"), adminText(adminLang,"تبديل النهار والليل"), "Toggle day and night")} aria-label={label(adminText(adminLang,"تغییر حالت روز و شب"), adminText(adminLang,"تبديل النهار والليل"), "Toggle day and night")}>{dayTheme ? <Moon /> : <Sun />}</Button>
            <Button variant="outline" size="icon" onClick={() => setAppearanceOpen(value => !value)} aria-expanded={appearanceOpen} title={label(adminText(adminLang,"تنظیم شفافیت"), adminText(adminLang,"ضبط الشفافية"), "Adjust transparency")} aria-label={label(adminText(adminLang,"تنظیم شفافیت"), adminText(adminLang,"ضبط الشفافية"), "Adjust transparency")}><SlidersHorizontal /></Button>
          </div>
          {appearanceOpen && <div className="admin-appearance glass mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-lg p-4">
            <label className="min-w-0 space-y-3"><span className="block text-sm">{label(adminText(adminLang,"شفافیت پنل‌ها"), adminText(adminLang,"شفافية اللوحات"), "Panel transparency")}</span><Slider aria-label={label(adminText(adminLang,"شفافیت پنل‌ها"), adminText(adminLang,"شفافية اللوحات"), "Panel transparency")} min={85} max={100} step={1} value={[surfaceOpacity]} onValueChange={changeOpacity} /></label>
            <output className="text-sm tabular-nums">{100 - surfaceOpacity}%</output>
          </div>}
        <div key={tab} className="admin-content animate-fade-up">
          {tab === "overview" ? <Overview onPick={openDept} /> : <div className="admin-surface">
          {tab === "orders" && (<div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[{ id: "all", label: t("all_depts") }, ...db.depts.filter((d) => d.id !== "d-halls").map((d) => ({ id: d.id, label: tl(d.name) }))].map((d) => {
                const n = d.id === "all" ? db.tickets.filter((x) => x.status === "new").length : db.tickets.filter((x) => x.deptId === d.id && x.status === "new").length;
                return <button key={d.id} onClick={() => setOrdDept(d.id)} className={cn("flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors", ordDept === d.id ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground")}>{d.label}{n > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warning px-1.5 text-[11px] font-bold text-background">{n}</span>}</button>;
              })}
            </div>
            <TicketBoard onManageRooms={moduleEnabled(db.business,"accommodation") ? () => setTab("accommodation") : undefined} onManageGuests={() => setTab("users")} key={ordDept} tickets={ordDept === "all" ? db.tickets : db.tickets.filter((x) => x.deptId === ordDept)} showDept={ordDept === "all"} />
          </div>)}
          {tab === "halls" && <TicketBoard tickets={db.tickets.filter((x) => x.deptId === "d-halls")} />}
          {tab === "depts" && <DepartmentsManager onMenu={(id) => setTab(`menu:${id}`)} />}
          {tab==='guest-access'&&<ReceptionAccessPanel/>}
          {tab==='sms-settings'&&<ReceptionAccessPanel initialTab="settings"/>}
          {tab === "users" && <AccountManager />}
          {inCatalog && (menuDept ? <div className="space-y-4">
            <label className="flex flex-wrap items-center gap-3 text-sm font-medium">
              {label(adminText(adminLang,"انتخاب بخش"), adminText(adminLang,"اختيار القسم"), "Select department")}
              <select className={field} value={menuDept.id} onChange={e => setTab(`menu:${e.target.value}`)}>
                {db.depts.map(d => <option key={d.id} value={d.id}>{tl(d.name)}</option>)}
              </select>
            </label>
            <MenuManager key={menuDept.id} deptId={menuDept.id} />
          </div> : <Button onClick={() => setTab("depts")}>{t("new_dept")}</Button>)}
          {tab === "rates" && <RatesTab />}
          {tab === "alerts" && <AlertsTab />}
          {tab === "ai" && <div className="space-y-6"><SecureLinkTab /><AISettingsTab section="key" /></div>}
          {tab === "languages" && <AISettingsTab section="languages" />}
          {tab === "slides" && <HomeSlidesTab />}
          {tab === "hotel" && <HotelSettingsTab />}
          {tab === "deployment" && <DeploymentTab />}
          {tab === "printers" && <PrintersTab />}
          {tab === "finance" && <FinancePanel />}
          {tab === "accommodation" && <AccommodationPanel/>}
          {tab === "housekeeping" && <AccommodationPanel initialTab="cleaning"/>}
          </div>}
        </div>
        </main>
      </div>
      {late.length > 0 && <button onClick={() => setDismissed(new Set())} className="animate-blink fixed bottom-6 start-6 z-40 flex items-center gap-2 rounded-full bg-destructive px-5 py-4 font-semibold text-destructive-foreground shadow-2xl"><AlertTriangle className="h-5 w-5" />{t("late_alert")} · {late.length}</button>}
      <Dialog open={lateNew.length > 0} onOpenChange={(o) => !o && hide()}>
        <DialogContent className="max-w-xl rounded-3xl border-4 border-destructive p-8">
          <div className="flex items-center gap-3 text-destructive"><AlertTriangle className="h-8 w-8 animate-blink" /><DialogTitle className="font-display text-3xl">{t("late_alert")}</DialogTitle></div>
          <DialogDescription>{t("late_sub")}</DialogDescription>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {lateNew.map((x) => <button key={x.id} onClick={() => { hide(); openDept(x.deptId); }} className="flex w-full items-center justify-between gap-3 rounded-xl bg-warning/15 p-3 text-start hover:bg-warning/25"><span className="font-semibold">{tl(db.depts.find((d) => d.id === x.deptId)?.name)} · {t("room")} {db.users.find((u) => u.id === x.guestId)?.room}</span><span className="text-sm text-muted-foreground" dir="ltr">#{x.code} · {Math.floor((Date.now() - x.createdAt) / 1000)}s</span></button>)}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Requests still "new" after `ms` since creation (re-evaluated every second). */
function useLate(tickets: Ticket[], ms: (deptId: string) => number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  return tickets.filter((x) => x.status === "new" && now - x.createdAt >= ms(x.deptId));
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
 const adminLang = useAdminLocale().lang;
 return <div className={cn("admin-card glass rounded-lg p-5", className)}>{children}</div>; }

function Overview({ onPick }: { onPick: (id: string) => void }) {
 const adminLang = useAdminLocale().lang;

  const { t, tl, lang } = useLang(); const { db, token } = useStore(); const money = useMoney();
  const [occupancy, setOccupancy] = useState<{occupiedRooms:number;residentGuests:number}|null>(null);
  const accommodationEnabled = moduleEnabled(db.business, "accommodation");
  useEffect(() => {
    if (!token || !accommodationEnabled) { setOccupancy(null); return; }
    let disposed = false, pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try { const value = await apiCurrentOccupancy({data:{token}}); if (!disposed) setOccupancy(value); }
      catch { if (!disposed) setOccupancy(null); }
      finally { pending = false; }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    const resume = () => { void refresh(); };
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", resume);
    return () => { disposed = true; clearInterval(timer); window.removeEventListener("focus",resume); document.removeEventListener("visibilitychange",resume); };
  }, [token, accommodationEnabled]);
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const today = db.tickets.filter((x) => x.createdAt >= day.getTime());
  const openN = db.tickets.filter((x) => x.status === "new" || x.status === "progress").length;
  const revenue = db.tickets.filter((x) => x.status !== "cancelled").reduce((s, x) => s + ticketTotal(db, x), 0);
  const stats: [string, string | number][] = [[t("today_orders"), today.length], [t("open_req"), openN], [t("revenue"), money(revenue)]];
  if (accommodationEnabled) stats.push(
    [lang === "fa" ? "اتاق‌های دارای مسافر" : lang === "tr" ? "Dolu odalar" : "Occupied rooms", occupancy?.occupiedRooms ?? "—"],
    [lang === "fa" ? "مسافران مقیم هتل" : lang === "tr" ? "Oteldeki misafirler" : "Guests currently staying", occupancy?.residentGuests ?? "—"],
  );
  const max = Math.max(1, ...db.depts.map((d) => db.tickets.filter((x) => x.deptId === d.id).length));
  return (
    <div className="space-y-6">
      <div className={cn("grid grid-cols-2 gap-4", accommodationEnabled ? "lg:grid-cols-5" : "lg:grid-cols-3")}>
        {stats.map(([l, v], i) => { const Icon = [ClipboardList, AlertTriangle, Coins, Hotel, Users][i] ?? BarChart3; return <Card key={l} className="admin-stat animate-fade-up"><div className="flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{l}</span><Icon className="h-5 w-5 text-primary" /></div><div className="mt-5 break-words text-2xl font-semibold sm:text-3xl" dir="auto">{v}</div><div className="admin-stat-rule mt-5 h-0.5 w-10 rounded-full bg-primary" /></Card>; })}
      </div>
      <AdminCharts />
      <section>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">{t("departments")}</h2><span className="text-xs text-muted-foreground">{db.depts.length}</span></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {db.depts.map((d) => { const all = db.tickets.filter((x) => x.deptId === d.id); const o = all.filter((x) => x.status === "new" || x.status === "progress").length; const nw = all.filter((x) => x.status === "new").length; return (
            <Button variant="ghost" key={d.id} onClick={() => onPick(d.id)} title={t("view_orders")} className="admin-department glass group block h-auto w-full whitespace-normal rounded-lg p-5 text-start">
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-medium">{tl(d.name)}{nw > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warning px-1.5 text-[11px] font-bold text-background">{nw}</span>}</span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="my-4 flex items-baseline gap-2"><span className="text-3xl font-semibold">{o}</span><span className="text-xs text-muted-foreground">{t("open_req")} · {all.length} {t("orders")}</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gold transition-all duration-1000 group-hover:brightness-125" style={{ width: `${(all.length / max) * 100}%` }} /></div>
            </Button>
          ); })}
        </div>
      </section>
    </div>
  );
}

function RatesTab() {
 const adminLang = useAdminLocale().lang;

  return <CurrencyRates />;
}

function AlertsTab() {
 const adminLang = useAdminLocale().lang;

  const { t, tl, lang } = useLang(); const { db, update } = useStore();
  const label = (fa: string, ar: string, en: string) => lang === "tr" ? adminText(lang,fa) : lang === "fa" ? fa : lang === "ar" ? ar : en;
  const def = db.rates.alert ?? 10;
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(db.depts.map((d) => [d.id, String(db.rates.alerts?.[d.id] ?? def)])));
  const valid = Object.values(v).every((x) => Number(x) > 0);
  const step = (id: string, delta: number) => setV((s) => ({ ...s, [id]: String(Math.max(1, (Number(s[id]) || def) + delta)) }));
  const setAll = (sec: number) => setV(Object.fromEntries(db.depts.map((d) => [d.id, String(sec)])));
  const save = () => { if (!valid) return; update((d) => ({ ...d, rates: { ...d.rates, alerts: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.round(Number(x))])) } })); toast.success("✓"); };
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0"><h2 className="admin-section-title"><BellRing />{t("alerts_tab")}</h2></div>
        <Button disabled={!valid} onClick={save}><Save />{t("save")}</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs"><span className="text-muted-foreground">{label(adminText(adminLang,"یکسان برای همه:"), adminText(adminLang,"للجميع:"), "Set all:")}</span>{[30, 60, 120, 300].map((sec) => <Button key={sec} size="sm" variant="outline" onClick={() => setAll(sec)}><Timer />{sec < 60 ? `${sec}s` : `${sec / 60}m`}</Button>)}</div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {db.depts.map((d) => { const Icon = DEPT_ICONS[d.kind]; const sec = Number(v[d.id]) || 0; return (
          <div key={d.id} className={cn("admin-tile space-y-3 p-4", d.active === false && "admin-tile-off")}>
            <div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary"><Icon className="h-5 w-5" /></span><span className="min-w-0 truncate font-semibold">{tl(d.name)}</span></div>
            <div className="flex items-center gap-2" dir="ltr">
              <Button size="icon" variant="outline" aria-label={`- ${tl(d.name)}`} onClick={() => step(d.id, -10)}><Minus /></Button>
              <input type="number" min={1} aria-label={`${t("alerts_tab")} ${tl(d.name)}`} value={v[d.id] ?? ""} onChange={(e) => setV({ ...v, [d.id]: e.target.value })} className={cn(field, "min-w-0 flex-1 text-center text-lg font-semibold tabular-nums")} />
              <Button size="icon" variant="outline" aria-label={`+ ${tl(d.name)}`} onClick={() => step(d.id, 10)}><Plus /></Button>
            </div>
            <div className="text-center text-xs text-muted-foreground">{sec >= 60 ? adminTemplate(adminLang,"{0} {1} {2}",Math.floor(sec / 60),label("دقیقه", "دقيقة", "min"),sec % 60 ? `${sec % 60} ${t("seconds")}` : "") : `${sec} ${t("seconds")}`}</div>
          </div>
        ); })}
      </div>
    </div>
  );
}
