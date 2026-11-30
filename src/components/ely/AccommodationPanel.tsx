import { Input } from "@/components/ui/input";
import { countryName } from "@/lib/guest-nationality";
import { GuestIdentityFields } from "./GuestIdentityFields";
import {ManualAccess,ReceptionDesk} from './ReceptionDesk';
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BedDouble,
  CalendarDays,
  ClipboardList,
  Sparkles,
  BarChart3,
  Plus,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  Download,
  Check,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import {
  addDays,
  businessToday,
  stayNights, roomOccupancyTone,
  type AccommodationData,
  type Room,
  type Stay,
} from "@/lib/accommodation";
import { moduleEnabled } from "@/lib/business";
import { marketRules, parseMoneyInput, moneyInputValue, formatBaseMoney } from "@/lib/market";
import { financeCsv } from "@/lib/finance-csv";
import { toast } from "sonner";
import { stayBill } from "@/lib/stay-billing";
import { matchesStayStatus } from "@/lib/occupancy";

const input =
  "w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30";
const tile = "rounded-2xl border border-border bg-background/80 p-4";
type Draft = Record<string, string | number | boolean | null>;
export function AccommodationPanel({ initialTab = "calendar" }: { initialTab?: string }) {
  const { db, me, loadAccommodation, accommodationAction } = useStore();
  const { lang } = useLang();
  const tr = lang === "tr";
  const l = (fa: string, turkish: string, english?: string) => (tr ? turkish : lang === "en" ? english || "Please review the room details and try again." : fa);
  const today = businessToday(db.market),
    market = marketRules(db.market);
  const [from, setFrom] = useState(today),
    [days, setDays] = useState(14),
    [tab, setTab] = useState(initialTab),
    [data, setData] = useState<AccommodationData | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [stayFilter, setStayFilter] = useState("active");
  const [dialog, setDialog] = useState<"room" | "stay" | "detail" | "confirm" | "billing" | null>(null),
    [draft, setDraft] = useState<Draft>({}),
    [selected, setSelected] = useState<Stay | null>(null),
    [confirm, setConfirm] = useState<{
      action: string;
      data: Record<string, unknown>;
      title: string;
      body: ReactNode;
    } | null>(null);
  const running = useRef(false),
    requestIds = useRef(new Map<string, string>()),
    generation = useRef(0),
    mounted = useRef(true);
  const enabled = moduleEnabled(db.business, "accommodation"),
    cleaning = moduleEnabled(db.business, "housekeeping");
  const date = (v: string) =>
    new Intl.DateTimeFormat(lang === "en" ? "en" : tr ? "tr-TR" : "fa-IR", {
      calendar: market.calendar,
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(v + "T12:00:00Z"));
  const num = (v: number) => new Intl.NumberFormat(lang === "en" ? "en" : tr ? "tr-TR" : "fa-IR").format(v);
  const status = (v: string) =>
    ({
      ready: l("آماده","Hazır","Ready"),
      dirty: l("نیازمند نظافت","Temizlik bekliyor","Needs cleaning"),
      maintenance: l("تعمیرات","Bakımda","Under maintenance"),
      reserved: l("رزرو","Rezervasyon","Reserved"),
      checked_in: l("مقیم","Konaklıyor","Checked in"),
      checked_out: l("خروج انجام شد","Çıkış yapıldı","Checked out"),
      cancelled: l("لغو شده","İptal","Cancelled"),
      no_show: l("عدم مراجعه","Gelmedi","No-show"),
      pending: l("در انتظار","Bekliyor","Pending"),
      in_progress: l("در حال نظافت","Temizleniyor","Cleaning in progress"),
      done: l("انجام شد","Tamamlandı","Completed"),
    })[v] || v;
  const roomTone = (room:Room) => roomOccupancyTone(room,data?.stays ?? [],today);
  const conditionClass = (room: Room) => "inline-block rounded-full px-2 py-1 text-xs font-bold " + (room.condition === "dirty" ? "bg-amber-300 text-amber-950" : room.condition === "ready" ? "bg-green-200 text-green-950" : "bg-slate-300 text-slate-950");
  const errorText = (e: unknown) => {
    const message = e instanceof Error ? e.message : String(e);
    const cases: [string, string, string][] = [
      [
        "version_conflict",
        "اطلاعات هم‌زمان تغییر کرده؛ صفحه تازه شد. دوباره بررسی کنید.",
        "Bilgiler değişti. Yenilendi; tekrar kontrol edin.",
      ],
      ["exclusion", "این اتاق در بازه انتخابی رزرو شده است.", "Oda bu tarihlerde rezerve."],
      ["hotel_room_number_unique", "شماره اتاق تکراری است.", "Oda numarası zaten var."],
      ["room_not_ready", "اتاق هنوز آماده تحویل نیست.", "Oda henüz hazır değil."],
      [
        "room_occupied",
        "مهمان قبلی هنوز از اتاق خارج نشده است.",
        "Önceki misafir henüz çıkış yapmadı.",
      ],
      ["capacity", "ظرفیت اتاق برای این تعداد مهمان کافی نیست.", "Oda kapasitesi yetersiz."],
      [
        "invalid_dates",
        "تاریخ ورود و خروج را بررسی کنید.",
        "Giriş ve çıkış tarihlerini kontrol edin.",
      ],
      [
        "check_in_date",
        "ورود فقط از روز ورود تا قبل از روز خروج امکان دارد.",
        "Giriş yalnızca rezervasyon tarih aralığında yapılabilir.",
      ],
      [
        "room_has_reservations",
        "این اتاق رزرو یا اقامت فعال دارد.",
        "Odanın aktif rezervasyonu veya konaklaması var.",
      ],
      ["room_unavailable", "اتاق غیرفعال یا در تعمیرات است.", "Oda pasif veya bakımda."],
      [
        "room_maintenance",
        "ابتدا وضعیت تعمیرات اتاق را اصلاح کنید.",
        "Önce bakım durumunu güncelleyin.",
      ],
      [
        "task_assigned_elsewhere",
        "این کار به همکار دیگری سپرده شده است.",
        "Bu görev başka personele atanmış.",
      ],
      ["Forbidden", "به این بخش دسترسی ندارید.", "Bu bölüme erişiminiz yok."],
      ["invalid_amount", "مبلغ معتبر و غیرمنفی وارد کنید.", "Geçerli, negatif olmayan bir tutar girin."],
      ["amount_precision", "تعداد رقم اعشار مبلغ صحیح نیست.", "Tutarın ondalık basamak sayısı geçersiz."],
      ["amount_limit", "مبلغ بیش از حد مجاز است.", "Tutar izin verilen sınırı aşıyor."],
      ["module_disabled", "این ماژول فعال نیست.", "Bu modül etkin değil."],
    ];
    const found = cases.find(([key]) => message.includes(key));
    return found
      ? l(found[1], found[2])
      : l("عملیات انجام نشد؛ ورودی‌ها و اتصال را بررسی و دوباره تلاش کنید.","İşlem başarısız. Bilgileri ve bağlantıyı kontrol edip tekrar deneyin.","Action failed. Check the details and connection and try again.");
  };
  async function refresh() {
    const seq = ++generation.current;
    try {
      const result = await loadAccommodation(from, addDays(from, days));
      if (mounted.current && seq === generation.current) {
        setData(result);
        setError("");
      }
    } catch (e) {
      if (mounted.current && seq === generation.current) setError(errorText(e));
    }
  }
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current++;
    };
  }, []);
  useEffect(() => {
    if (!enabled) return;
    void refreshRef.current();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !running.current) void refreshRef.current();
    }, 15000);
    return () => {
      clearInterval(timer);
      generation.current++;
    };
  }, [from, days, enabled]);
  async function run(action: string, payload: Record<string, unknown>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const key = JSON.stringify([action, payload]);
    let id = requestIds.current.get(key);
    if (!id) {
      id = crypto.randomUUID();
      requestIds.current.set(key, id);
    }
    try {
      await accommodationAction(id, action as Parameters<typeof accommodationAction>[1], payload);
      requestIds.current.delete(key);
      setDialog(null);
      setConfirm(null);
      toast.success(l("ذخیره شد","Kaydedildi","Saved"));
      await refreshRef.current();
    } catch (e) {
      toast.error(errorText(e));
      await refreshRef.current();
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  function roomForm(room?: Room) {
    setDraft(
      room
        ? { ...room }
        : {
            id: crypto.randomUUID(),
            number: "",
            floor: "",
            room_type: "",
            capacity: 2,
            condition: "ready",
            active: true,
            note: "",
          },
    );
    setDialog("room");
  }
  function stayForm(stay?: Stay, roomId?: string, start = today) {
    setDraft(
      stay
        ? { ...stay, phone: stay.phone || "", rateInput: stay.nightly_rate == null ? "" : moneyInputValue(stay.nightly_rate,db.market), paidInput:moneyInputValue(stay.paid_amount ?? 0,db.market) }
        : {
            id: crypto.randomUUID(),
            room_id:
              roomId ||
              data?.rooms.find((r) => r.active && r.condition !== "maintenance")?.id ||
              "",
            guest_name: "",
            phone: "",
            party_size: 1,
            arrival: start,
            departure: addDays(start, 1),
            note: "",
            rateInput: "",
            paidInput: "0",
          },
    );
    setDialog("stay");
  }
  function billingForm(stay:Stay) {
    setDraft({...stay, rateInput:stay.nightly_rate == null ? "" : moneyInputValue(stay.nightly_rate,db.market),paidInput:moneyInputValue(stay.paid_amount ?? 0,db.market)});
    setDialog("billing");
  }
  function saveWithBilling(action:"save_stay"|"save_billing") {
    try {
      if(action === "save_stay" && (!draft["nationality"] || !draft["document_type"] || !String(draft["document_number"]||"").trim())) { toast.error(l("ملیت و مشخصات مدرک را تکمیل کنید","Uyruk ve belge bilgilerini doldurun","Complete nationality and document details")); return; }
      const {rateInput,paidInput,...payload}=draft;
      void run(action,{...payload,nightly_rate:parseMoneyInput(String(rateInput ?? ""),db.market),paid_amount:parseMoneyInput(String(paidInput ?? "0"),db.market)});
    } catch(e) { toast.error(errorText(e)); }
  }
  function ask(action: string, payload: Record<string, unknown>, title: string, body: ReactNode) {
    setConfirm({ action, data: payload, title, body });
    setDialog("confirm");
  }
  function download(rows: unknown[][], name: string) {
    const url = URL.createObjectURL(
      new Blob([financeCsv(rows)], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const taskWritable = (assigned: string | null | undefined) =>
    data?.canManage || !assigned || assigned === me?.id;
  const roomWritable = (id: string) =>
    taskWritable(
      data?.tasks.find((t) => t.room_id === id && ["pending", "in_progress"].includes(t.status))
        ?.assigned_to,
    );
  const roomName = (id: string) => data?.rooms.find((r) => r.id === id)?.number || "—";
  const field = (
    label: string,
    key: string,
    type = "text",
    extra: Record<string, unknown> = {},
  ) => (
    <label className="space-y-1.5 text-sm">
      <span className="block text-muted-foreground">{label}</span>
      <Input
        aria-label={label}
        className={input}
        type={type}
        value={String(draft[key] ?? "")}
        onChange={(e) =>
          setDraft((d) => ({
            ...d,
            [key]: type === "number" ? Number(e.target.value) : e.target.value,
          }))
        }
        {...extra}
      />
      {type === "date" && draft[key] && (
        <span className="block text-xs text-primary">{date(String(draft[key]))}</span>
      )}
    </label>
  );
  const roomSelect = (value: string, change: (v: string) => void) => (
    <select
      aria-label={l("اتاق","Oda","Room")}
      className={input}
      value={value}
      onChange={(e) => change(e.target.value)}
      required
    >
      <option value="">{l("انتخاب اتاق","Oda seçin","Select a room")}</option>
      {data?.rooms
        .filter((r) => r.active)
        .map((r) => (
          <option key={r.id} value={r.id}>
            {r.number} · {r.room_type} · {num(r.capacity)} {l("نفر","kişi","guests")} ·{" "}
            {status(r.condition)}
            {r.occupied ? " · " + l("مقیم دارد","Dolu","Occupied") : ""}
          </option>
        ))}
    </select>
  );
  if (!enabled)
    return (
      <p className={tile}>
        {l("مدیریت اتاق و اقامت از تنظیمات ماژول‌های سوپرادمین فعال می‌شود.","Oda ve konaklama modülü süper yönetici ayarlarından etkinleştirilir.","Enable rooms and stays in the super admin settings.")}
      </p>
    );
  const manage = data?.canManage === true,
    visibleTab = manage ? tab : tab === "rooms" ? "rooms" : "cleaning";
  const tabs: [string, string, typeof BedDouble][] = [
    ...(manage
      ? ([
          ...(me?.role==="admin"?[["hours",l("ساعت ورود و خروج","Giriş ve çıkış saatleri","Check-in and checkout hours"),CalendarDays]]:[]),
          ["notes",l("یادداشت و یادآور","Notlar ve hatırlatıcılar","Notes and reminders"),ClipboardList],
          ["calendar", l("تقویم اتاق‌ها","Oda takvimi","Room calendar"), CalendarDays],
          ["stays", l("رزرو و اقامت","Rezervasyonlar","Reservations"), ClipboardList],
        ] as [string, string, typeof BedDouble][])
      : []),
    ["rooms", l("اتاق‌ها","Odalar","Rooms"), BedDouble],
    ...(cleaning
      ? ([["cleaning", l("خانه‌داری","Kat hizmetleri","Housekeeping"), Sparkles]] as [
          string,
          string,
          typeof BedDouble,
        ][])
      : []),
    ...(manage
      ? ([["reports", l("گزارش‌ها","Raporlar","Reports"), BarChart3]] as [
          string,
          string,
          typeof BedDouble,
        ][])
      : []),
  ];
  const matches = (text: string) =>
    text
      .toLocaleLowerCase(tr ? "tr" : "fa")
      .includes(search.trim().toLocaleLowerCase(tr ? "tr" : "fa"));
  const rooms =
    data?.rooms.filter(
      (r) =>
        matches(r.number + " " + r.floor + " " + r.room_type) &&
        (filter === "all" ||
          (filter === "inactive" && !r.active) ||
          (r.active && (filter === r.condition || (filter === "occupied" && r.occupied)))),
    ) || [];
  const stays =
    data?.stays.filter(
      (s) =>
        matches(s.guest_name + " " + s.phone + " " + roomName(s.room_id) + " " + s.code) &&
        matchesStayStatus(s.status, stayFilter),
    ) || [];
  const dateList = Array.from({ length: days }, (_, i) => addDays(from, i));
  const activeStay = (selected && data?.stays.find((s) => s.id === selected.id)) || selected;
  const amount = (value:number) => formatBaseMoney(value,lang,db.market);
  function billSummary(stay: Pick<Stay,"arrival"|"departure"> & Partial<Stay>) {
    const {nights,total,paid,due,refund,actual}=stayBill(stay,db.market);
    return <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border p-3 text-sm">
      <dt>{actual?l("شب‌های واقعی اقامت","Gerçek konaklama geceleri","Actual nights stayed"):l("شب‌های اقامت (برآورد تا خروج)","Tahmini konaklama geceleri","Estimated nights until checkout")}</dt><dd>{Number.isFinite(nights)?num(nights):"—"}</dd>
      <dt>{l("هزینه کل اقامت","Toplam konaklama ücreti","Total accommodation")}</dt><dd>{total==null?l("نرخ ثبت نشده","Fiyat girilmedi","Rate not set"):amount(total)}</dd>
      <dt>{l("مجموع پرداختی مشتری","Toplam ödenen","Total paid")}</dt><dd>{amount(paid)}</dd>
      <dt>{l("باقی‌مانده پرداخت","Kalan ödeme","Balance due")}</dt><dd className="font-bold">{due==null?"—":amount(due)}</dd>
      <dt>{l("مبلغ قابل برگشت به مسافر","Misafire iade edilecek tutar","Refund due to guest")}</dt><dd className="font-bold text-primary">{refund==null?"—":amount(refund)}</dd>
    </dl>;
  }
  const billingFields = () => {
    let rate:number|null=null, paid=0;
    try { rate=parseMoneyInput(String(draft["rateInput"]??""),db.market); } catch { /* Incomplete input. */ }
    try { paid=parseMoneyInput(String(draft["paidInput"]??"0"),db.market); } catch { /* Validated at submit. */ }
    return <>
      {field(l("قیمت هر شب","Gecelik ücret","Nightly rate")+` (${market.currency})`,"rateInput","text",{required:true,inputMode:"decimal",maxLength:16})}
      {field(l("مجموع پرداختی مشتری","Toplam ödenen","Total paid")+` (${market.currency})`,"paidInput","text",{required:true,inputMode:"decimal",maxLength:16})}
      <div className="col-span-2">{billSummary({...draft,arrival:String(draft["arrival"]),departure:String(draft["departure"]),nightly_rate:rate,paid_amount:paid} as Partial<Stay> & Pick<Stay,"arrival"|"departure">)}</div>
    </>;
  };
  return (
    <section
      className="space-y-5"
      dir={tr ? "ltr" : "rtl"}
      aria-label={l("اتاق و اقامت","Odalar ve konaklama","Rooms and stays")}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-medium text-primary">{date(data?.today || today)}</p>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <BedDouble className="h-6 w-6" />
            {l("اتاق و اقامت","Odalar ve konaklama","Rooms and stays")}
          </h2>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            disabled={busy}
            aria-label={l("بروزرسانی","Yenile","Refresh")}
            onClick={() => void refresh()}
          >
            <RefreshCw className={busy ? "animate-spin" : ""} />
          </Button>
          {manage && (
            <Button onClick={() => stayForm()} disabled={!data?.rooms.some((r) => r.active)}>
              <Plus />
              {l("رزرو جدید","Yeni rezervasyon","New reservation")}
            </Button>
          )}
        </div>
      </header>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm"
        >
          {error}
        </div>
      )}
      {!data && !error && (
        <p role="status" className={tile}>
          {l("در حال دریافت وضعیت اتاق‌ها…","Odalar yükleniyor…","Loading rooms…")}
        </p>
      )}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [
                l("مقیم / اتاق فعال","Dolu / aktif oda","Occupied / active rooms"),
                `${num(data.summary.inHouse)} / ${num(data.rooms.filter((r) => r.active).length)}`,
              ],
              [l("آماده تحویل","Teslime hazır","Ready for arrival"), num(data.summary.ready)],
              [
                l("ورود / خروج امروز","Bugün giriş / çıkış","Arrivals / departures today"),
                `${num(data.summary.arrivals)} / ${num(data.summary.departures)}`,
              ],
              [l("نیازمند نظافت","Temizlik bekliyor","Needs cleaning"), num(data.summary.dirty)],
            ].map(([label, value]) => (
              <div key={label} className={tile}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p dir="ltr" className="mt-3 text-start text-2xl font-semibold tabular-nums">
                  {value}
                </p>
              </div>
            ))}
          </div>
          {manage && data.summary.overdue > 0 && (
            <p className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-600">
              {num(data.summary.overdue)}{" "}
              {l("اقامت از موعد خروج گذشته است؛ اتاق تا ثبت خروج قابل تحویل نیست.","konaklamanın çıkış tarihi geçti; çıkış kaydı yapılmadan oda teslim edilemez.","stays are overdue for checkout. Check the guest out before assigning the room.")}
            </p>
          )}
          <nav
            className="flex gap-2 overflow-x-auto border-b border-border pb-3"
            aria-label={l("بخش‌های اقامت","Konaklama bölümleri","Accommodation sections")}
          >
            {tabs.map(([id, label, Icon]) => (
              <Button
                key={id}
                className="shrink-0"
                variant={visibleTab === id ? "default" : "ghost"}
                onClick={() => {
                  setTab(id);
                  setFilter("all");
                  setSearch("");
                }}
                aria-pressed={visibleTab === id}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Button>
            ))}
          </nav>
          {manage && ["calendar", "stays", "reports"].includes(visibleTab) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="icon"
                variant="outline"
                aria-label={l("بازه قبل","Önceki dönem","Previous period")}
                onClick={() => setFrom(addDays(from, -days))}
              >
                <ArrowRight />
              </Button>
              <label className="text-xs text-muted-foreground">
                {l("از تاریخ","Başlangıç","Start")}
                <input
                  className={input}
                  aria-label={l("از تاریخ","Başlangıç","Start")}
                  type="date"
                  value={from}
                  onChange={(e) => {
                    if (e.target.value) setFrom(e.target.value);
                  }}
                />
              </label>
              <select
                aria-label={l("طول بازه","Dönem uzunluğu","Period length")}
                className={input + " !w-auto"}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              >
                {[7, 14, 30].map((n) => (
                  <option key={n} value={n}>
                    {num(n)} {l("روز","gün","days")}
                  </option>
                ))}
              </select>
              <Button
                size="icon"
                variant="outline"
                aria-label={l("بازه بعد","Sonraki dönem","Next period")}
                onClick={() => setFrom(addDays(from, days))}
              >
                <ArrowLeft />
              </Button>
              <Button variant="ghost" onClick={() => setFrom(today)}>
                {l("امروز","Bugün","Today")}
              </Button>
              <span className="text-xs text-muted-foreground">
                {date(from)} — {date(addDays(from, days - 1))}
              </span>
            </div>
          )}
          {visibleTab==="hours" && me?.role==="admin" && <ReceptionDesk mode="hours"/>}
          {visibleTab==="notes" && <ReceptionDesk mode="notes" rooms={data?.rooms}/>}
          {visibleTab === "calendar" && (
            <>
              <div className="flex flex-wrap gap-4 text-xs">
                <Legend
                  color="bg-red-500"
                  text={l("اقامت / اقامت انجام‌شده","Konaklama / tamamlanan konaklama","Current or completed stay")}
                />
                <Legend color="bg-blue-500" text={l("یک روز تا خروج","Çıkışa bir gün","One day to checkout")} />
                <Legend color="bg-purple-500" text={l("دو روز تا خروج","Çıkışa iki gün","Two days to checkout")} />
                <Legend color="bg-slate-400" text={l("رزرو","Rezervasyon","Reserved")} />
                <span className="text-muted-foreground">
                  {l("برای رزرو، خانه خالی تقویم را بزنید.","Rezervasyon için boş hücreye tıklayın.","Select an empty cell to reserve a room.")}
                </span>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-border" role="region" tabIndex={0} aria-label={l("تقویم اتاق‌ها؛ برای دیدن روزهای بیشتر حرکت کنید","Oda takvimi; diğer günler için kaydırın","Room calendar; scroll to see more dates")}>
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th scope="col" className="sticky start-0 z-10 min-w-28 bg-background p-3 text-start">
                        {l("اتاق","Oda","Room")}
                      </th>
                      {dateList.map((day) => (
                        <th
                          key={day}
                          scope="col"
                          className={
                            "min-w-28 border-s border-border p-2 text-xs " +
                            (day === today ? "bg-primary/10 text-primary" : "bg-background")
                          }
                        >
                          <span className="block">
                            {new Intl.DateTimeFormat(lang === "en" ? "en" : tr ? "tr" : "fa", {
                              weekday: "short",
                              timeZone: "UTC",
                            }).format(new Date(day + "T12:00:00Z"))}
                          </span>
                          {date(day)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.rooms
                      .filter((r) => r.active || data.allocations.some((a) => a.room_id === r.id))
                      .map((r) => (
                        <tr key={r.id}>
                          <th scope="row" className="sticky start-0 z-10 border-t border-border bg-background p-3 text-start">
                            <span className="block">{r.number}</span>
                            <span className={conditionClass(r)}>
                              {status(r.condition)} {r.occupied && " · " + l("مقیم دارد","Dolu","Occupied")}
                            </span>
                          </th>
                          {dateList.map((day) => {
                            const a = data.allocations.find(
                              (a) => a.room_id === r.id && a.starts_on <= day && a.ends_on > day,
                            );
                            const s = a && data.stays.find((s) => s.id === a.stay_id);
                            return (
                              <td key={day} className="border-s border-t border-border p-1">
                                <button
                                  className={
                                    "min-h-14 w-full rounded-lg p-2 text-start text-xs transition-colors duration-150 motion-reduce:transition-none " +
                                    (a
                                      ? a.state === "reserved"
                                        ? "bg-slate-200 text-slate-900 hover:bg-slate-300"
                                        : stayNights(day,a.ends_on) === 1 ? "bg-blue-200 text-blue-950" : stayNights(day,a.ends_on) === 2 ? "bg-purple-200 text-purple-950" : "bg-red-200 text-red-950"
                                      : "hover:bg-primary/10 disabled:opacity-30")
                                  }
                                  disabled={
                                    !s &&
                                    (day < today || !r.active || r.condition === "maintenance")
                                  }
                                  aria-label={
                                    s
                                      ? `${r.number} · ${s.guest_name} · ${date(day)}`
                                      : `${l("رزرو اتاق","Oda rezervasyonu","Room reservation")} ${r.number} · ${date(day)}`
                                  }
                                  onClick={() => {
                                    if (s) {
                                      setSelected(s);
                                      setDialog("detail");
                                    } else stayForm(undefined, r.id, day);
                                  }}
                                >
                                  {s ? (
                                    <>
                                      <span className="block max-w-28 truncate font-medium">
                                        {s.guest_name}
                                      </span>
                                      <span className="block opacity-75">#{s.code}</span>
                                    </>
                                  ) : (
                                    <span className="block text-center text-muted-foreground">
                                      {r.condition === "maintenance" ? "—" : "+"}
                                    </span>
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {!data.rooms.length && (
                <Empty>
                  {l("اول اتاق‌ها را تعریف کنید؛ سپس رزرو و تقویم آماده استفاده است.","Önce odaları tanımlayın; ardından rezervasyon ve takvim kullanılabilir.","Add the first room to open reservations and the calendar.")}
                  <Button onClick={() => roomForm()}>
                    <Plus />
                    {l("اولین اتاق","İlk oda","First room")}
                  </Button>
                </Empty>
              )}
              <p className="text-xs text-muted-foreground">
                {l("هر خانه یک شب است؛ روز خروج به رزرو بعدی تعلق می‌گیرد. ورود واقعی فقط به اتاق آماده و خالی مجاز است.","Her hücre bir gecedir; çıkış günü sonraki rezervasyona aittir. Giriş için oda boş ve hazır olmalıdır.","Each cell is one night. The departure date is available for the next booking. Check-in requires a vacant, ready room.")}
              </p>
            </>
          )}
          {["rooms", "stays"].includes(visibleTab) && (
            <div className="flex flex-wrap gap-2">
              <input
                aria-label={l("جستجو","Ara","Search")}
                className={input + " flex-1"}
                placeholder={l("جستجو…","Ara…","Search…")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                aria-label={l("وضعیت","Durum","Status")}
                className={input + " !w-auto"}
                value={visibleTab === "rooms" ? filter : stayFilter}
                onChange={(e) => visibleTab === "rooms" ? setFilter(e.target.value) : setStayFilter(e.target.value)}
              >
                {visibleTab !== "rooms" && <option value="active">{l("رزروها و اقامت‌های فعال","Aktif rezervasyonlar ve konaklamalar","Active reservations and stays")}</option>}
                <option value="all">{l("همه وضعیت‌ها (با سوابق)","Tüm durumlar (geçmiş dahil)","All statuses (including history)")}</option>
                {(visibleTab === "rooms"
                  ? ["ready", "dirty", "maintenance", "occupied", "inactive"]
                  : ["reserved", "checked_in", "checked_out", "cancelled", "no_show"]
                ).map((v) => (
                  <option key={v} value={v}>
                    {v === "occupied"
                      ? l("مقیم دارد","Dolu","Occupied")
                      : v === "inactive"
                        ? l("غیرفعال","Pasif","Inactive")
                        : status(v)}
                  </option>
                ))}
              </select>
              {visibleTab === "rooms" && manage && (
                <Button onClick={() => roomForm()}>
                  <Plus />
                  {l("اتاق جدید","Yeni oda","New room")}
                </Button>
              )}
            </div>
          )}
          {visibleTab === "rooms" && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {rooms.map((r) => (
                <article key={r.id} data-room-tone={roomTone(r)} className={tile + (!r.active ? " opacity-60" : "")}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xl font-bold">{r.number}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {r.room_type || l("اتاق","Oda","Room")} · {l("طبقه","Kat","Floor")} {r.floor || "—"}
                      </p>
                    </div>
                    <BedDouble className="text-primary" />
                  </div>
                  <div className="my-4 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-secondary px-2 py-1">
                      {num(r.capacity)} {l("نفر","kişi","guests")}
                    </span>
                    <span
                      className={conditionClass(r)}
                    >
                      {status(r.condition)}
                    </span>
                    {roomTone(r) === "gray" && r.active && r.condition !== "maintenance" && <span className="rounded-full bg-slate-200 px-2 py-1 font-bold text-slate-900">{status("reserved")}</span>}
                    {["blue","purple"].includes(roomTone(r)) && <span className="rounded-full bg-background px-2 py-1 font-bold">{lang==="tr"?"Çıkış":lang==="en"?"Checkout":"خروج"} · {date(r.currentDeparture ?? data.stays.find(s=>s.room_id===r.id && s.status==="checked_in")!.departure)}</span>}
                    {r.occupied && (
                      <span className="rounded-full bg-primary/10 px-2 py-1">
                        {l("مقیم دارد","Dolu","Occupied")}
                      </span>
                    )}
                    {!r.active && <span>{l("غیرفعال","Pasif","Inactive")}</span>}
                  </div>
                  {r.note && <p className="mb-3 text-xs text-muted-foreground">{r.note}</p>}
                  <div className="flex flex-wrap gap-2">
                    {manage && (
                      <Button size="sm" variant="outline" onClick={() => roomForm(r)}>
                        {l("ویرایش","Düzenle","Edit")}
                      </Button>
                    )}
                    {r.active &&
                      r.condition !== "maintenance" &&
                      (r.condition === "dirty" ? (
                        <Button
                          size="sm"
                          disabled={busy || !roomWritable(r.id)}
                          onClick={() =>
                            ask(
                              "ready",
                              { id: r.id, version: r.version },
                              l("تأیید آماده‌بودن اتاق","Odanın hazır olduğunu onaylayın","Confirm the room is ready"),
                              l("فقط پس از بررسی نظافت اتاق تأیید کنید.","Yalnızca temizlik kontrolünden sonra onaylayın.","Confirm after inspecting the room."),
                            )
                          }
                        >
                          <Check />
                          {l("اتاق آماده است","Oda hazır","Room ready")}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() =>
                            ask(
                              "request_clean",
                              { id: r.id, version: r.version },
                              l("درخواست نظافت","Temizlik isteği","Request cleaning"),
                              `${l("اتاق","Oda","Room")} ${r.number}`,
                            )
                          }
                        >
                          {l("نظافت","Temizlik","Cleaning")}
                        </Button>
                      ))}
                  </div>
                </article>
              ))}
              {!rooms.length && (
                <Empty>{l("اتاقی با این مشخصات نیست.","Bu özelliklerde oda yok.","No matching rooms.")}</Empty>
              )}
            </div>
          )}
          {visibleTab === "stays" && (
            <div className="space-y-2">
              {stays.map((s) => (
                <button
                  key={s.id}
                  className={
                    tile +
                    " flex w-full flex-wrap items-center justify-between gap-3 text-start transition-colors hover:border-primary/50"
                  }
                  onClick={() => {
                    setSelected(s);
                    setDialog("detail");
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span className="grid min-h-12 min-w-12 place-items-center rounded-xl bg-primary/10 px-2 font-bold text-primary">
                      {roomName(s.room_id)}
                    </span>
                    <div>
                      <p className="font-semibold">{s.guest_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        #{s.code} · {num(s.party_size)} {l("نفر","kişi","guests")}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs">
                    <p>
                      {date(s.arrival)} ← {date(s.departure)}
                    </p>
                    <p className="mt-2 text-primary">
                      {status(s.status)} · {num(stayNights(s.arrival, s.departure))}{" "}
                      {l("شب","gece","nights")}
                    </p>
                  </div>
                </button>
              ))}
              {!stays.length && (
                <Empty>
                  {l("رزرو یا اقامتی در این بازه پیدا نشد.","Bu dönemde rezervasyon veya konaklama bulunamadı.","No reservations or stays in this period.")}
                </Empty>
              )}
            </div>
          )}
          {visibleTab === "cleaning" && (
            <>
              <p className="text-sm text-muted-foreground">
                {l("بعد از خروج یا جابه‌جایی مهمان، اتاق خودکار در صف نظافت قرار می‌گیرد. درخواست‌های مهمان در بخش پیگیری سفارش‌ها هستند.","Çıkış veya oda değişikliğinden sonra oda temizlik sırasına alınır. Misafir talepleri sipariş takibindedir.","Checkout and room changes add the room to the cleaning queue. Guest requests appear in order tracking.")}
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {data.tasks
                  .filter((t) => t.status === "pending" || t.status === "in_progress")
                  .map((task) => (
                    <article key={task.id} className={tile}>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold">
                          {l("اتاق","Oda","Room")} {roomName(task.room_id)}
                        </h3>
                        <span className="text-xs text-primary">{status(task.status)}</span>
                      </div>
                      <p className="my-3 text-sm text-muted-foreground">
                        {task.note === "checkout_cleanup"
                          ? l("آماده‌سازی پس از خروج","Çıkış sonrası hazırlık","Prepare after checkout")
                          : task.note === "room_move_cleanup"
                            ? l("آماده‌سازی پس از جابه‌جایی","Oda değişikliği sonrası hazırlık","Prepare after room change")
                            : task.note || l("نظافت اتاق","Oda temizliği","Room cleaning")}
                      </p>
                      {manage ? (
                        <select
                          aria-label={l("مسئول نظافت","Temizlik sorumlusu","Assigned cleaner")}
                          className={input}
                          value={task.assigned_to || ""}
                          disabled={busy || !taskWritable(task.assigned_to)}
                          onChange={(e) =>
                            void run("assign_task", {
                              id: task.id,
                              version: task.version,
                              assigned_to: e.target.value,
                            })
                          }
                        >
                          <option value="">{l("بدون مسئول مشخص","Atanmamış","Unassigned")}</option>
                          {data.cleaners.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-xs">
                          {data.cleaners.find((p) => p.id === task.assigned_to)?.name ||
                            l("بدون مسئول مشخص","Atanmamış","Unassigned")}
                        </p>
                      )}
                      <div className="mt-3 flex gap-2">
                        {task.status === "pending" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || !taskWritable(task.assigned_to)}
                            onClick={() =>
                              void run("start_task", { id: task.id, version: task.version })
                            }
                          >
                            {l("شروع نظافت","Temizliğe başla","Start cleaning")}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          disabled={busy || !taskWritable(task.assigned_to)}
                          onClick={() =>
                            ask(
                              "finish_task",
                              { id: task.id, version: task.version },
                              l("نظافت تمام شد؟","Temizlik tamamlandı mı?","Is cleaning complete?"),
                              l("اتاق آماده تحویل به مهمان بعدی می‌شود.","Oda sonraki misafire teslime hazır olacak.","The room will be ready for the next guest."),
                            )
                          }
                        >
                          <Check />
                          {l("پایان و آماده‌سازی","Bitir ve hazırla","Finish and mark ready")}
                        </Button>
                      </div>
                    </article>
                  ))}
              </div>
              {!data.tasks.some((t) => ["pending", "in_progress"].includes(t.status)) && (
                <Empty>
                  <Sparkles className="text-primary" />
                  {l("همه کارهای نظافت انجام شده‌اند.","Tüm temizlik görevleri tamamlandı.","All cleaning tasks are complete.")}
                </Empty>
              )}
            </>
          )}
          {visibleTab === "reports" && (
            <>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    download(
                      [
                        [
                          l("تاریخ میلادی","Tarih","Date"),
                          l("تاریخ نمایش","Görünen tarih","Displayed date"),
                          l("شب اقامت","Konaklanan oda","Occupied rooms"),
                          l("شب رزرو","Rezerve oda","Reserved rooms"),
                          l("اتاق فعال فعلی","Mevcut aktif oda","Active rooms"),
                        ],
                        ...data.daily.map((d) => [
                          d.day,
                          date(d.day),
                          d.occupied,
                          d.reserved,
                          d.capacity,
                        ]),
                      ],
                      `occupancy-${from}.csv`,
                    )
                  }
                >
                  <Download />
                  {l("خروجی اشغال اتاق","Doluluk CSV","Occupancy CSV")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    download(
                      [
                        [
                          l("شماره","No","No."),
                          l("مهمان","Misafir","Guest"),
                          l("اتاق","Oda","Room"),
                          l("ورود","Giriş","Arrival"),
                          l("خروج","Çıkış","Departure"),
                          l("وضعیت","Durum","Status"),
                          l("تعداد نفر","Kişi","Guests"),
                        ],
                        ...data.stays.map((s) => [
                          s.code,
                          s.guest_name,
                          roomName(s.room_id),
                          s.arrival,
                          s.departure,
                          status(s.status),
                          s.party_size,
                        ]),
                      ],
                      `stays-${from}.csv`,
                    )
                  }
                >
                  <Download />
                  {l("خروجی اقامت‌ها","Konaklama CSV","Stays CSV")}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {l("اقامت و رزرو جدا گزارش می‌شوند؛ روزهای آینده برنامه‌ریزی اقامت هستند. ظرفیت مبنا تعداد اتاق‌های فعال فعلی است؛ این گزارش مالی نیست.","Konaklama ve rezervasyon ayrı raporlanır; gelecekteki günler konaklama planıdır. Kapasite mevcut aktif oda sayısıdır; bu bir mali rapor değildir.","Reservations and stays are reported separately. Future dates show planned stays. Capacity counts active rooms.")}
              </p>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-start text-sm">
                  <thead className="bg-secondary">
                    <tr>
                      {[
                        l("تاریخ","Tarih","Date"),
                        l("اقامت","Konaklama","Stay"),
                        l("رزرو","Rezervasyon","Reserved"),
                        l("اشغال از ظرفیت فعلی","Mevcut kapasite doluluğu","Occupancy of available capacity"),
                      ].map((t) => (
                        <th key={t} className="p-3 text-start">
                          {t}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.daily.map((d) => (
                      <tr key={d.day} className="border-t border-border">
                        <td className="whitespace-nowrap p-3">{date(d.day)}</td>
                        <td className="p-3">{num(d.occupied)}</td>
                        <td className="p-3">{num(d.reserved)}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-secondary">
                              <div
                                className="h-full bg-primary"
                                style={{
                                  width:
                                    Math.min(
                                      100,
                                      d.capacity ? (d.occupied / d.capacity) * 100 : 0,
                                    ) + "%",
                                }}
                              />
                            </div>
                            {d.capacity
                              ? num(Math.round((d.occupied / d.capacity) * 100)) + "%"
                              : "—"}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm">
                {l("لغو رزرو","İptal","Cancel")}: {num(data.summary.cancelled)} ·{" "}
                {l("عدم مراجعه","Gelmeyen","No-shows")}: {num(data.summary.noShow)}
              </p>
              <details className={tile}>
                <summary className="cursor-pointer font-medium">
                  {l("آخرین تغییرات","Son değişiklikler","Recent changes")}
                </summary>
                <div className="mt-3 space-y-2 text-xs">
                  {data.events.slice(0, 30).map((e) => (
                    <div
                      key={e.id}
                      className="flex flex-wrap justify-between gap-2 border-t border-border py-2"
                    >
                      <span>
                        {e.actor_name} ·{" "}
                        {(
                          {
                            save_room: l("ویرایش اتاق","Oda kaydı","Room record"),
                            save_stay: l("ثبت رزرو","Rezervasyon kaydı","Reservation record"),
                            check_in: l("ورود","Giriş","Arrival"),
                            check_out: l("خروج","Çıkış","Departure"),
                            move: l("جابه‌جایی","Oda değişikliği","Room change"),
                            extend: l("تغییر تاریخ خروج","Çıkış tarihi değişikliği","Change departure date"),
                            cancel: l("لغو","İptal","Cancelled"),
                            no_show: l("عدم مراجعه","Gelmedi","No-show"),
                            ready: l("اتاق آماده","Oda hazır","Room ready"),
                            request_clean: l("درخواست نظافت","Temizlik isteği","Request cleaning"),
                            assign_task: l("تعیین مسئول","Görev ataması","Assign task"),
                            start_task: l("شروع نظافت","Temizlik başladı","Cleaning started"),
                            finish_task: l("پایان نظافت","Temizlik bitti","Cleaning complete"),
                          } as Record<string, string>
                        )[e.action] || e.action}
                      </span>
                      <time>
                        {new Intl.DateTimeFormat(lang === "en" ? "en" : tr ? "tr-TR" : "fa-IR", {
                          calendar: market.calendar,
                          timeZone: market.timeZone,
                          dateStyle: "short",
                          timeStyle: "short",
                        }).format(new Date(e.created_at))}
                      </time>
                    </div>
                  ))}
                </div>
              </details>
            </>
          )}
        </>
      )}
      <Dialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setDialog(null);
        }}
      >
        <DialogContent
          dir={tr ? "ltr" : "rtl"}
          className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-xl"
        >
          <DialogTitle>
            {dialog === "room"
              ? l("مشخصات اتاق","Oda bilgileri","Room details")
              : dialog === "stay"
                ? l("رزرو اتاق","Oda rezervasyonu","Room reservation")
                : dialog === "confirm"
                  ? confirm?.title
                  : l("جزئیات اقامت","Konaklama ayrıntıları","Stay details")}
          </DialogTitle>
          <DialogDescription asChild><div>
            {dialog === "confirm"
              ? confirm?.body
              : dialog === "room"
                ? l("شماره اتاق باید یکتا باشد؛ سوابق با غیرفعال‌کردن حفظ می‌شوند.","Oda numarası benzersiz olmalıdır; devre dışı bırakmak geçmişi silmez.","Each room needs a unique number. Deactivating a room preserves its history.")
                : l("ورود، خروج و جابه‌جایی با ثبت سابقه انجام می‌شود.","Giriş, çıkış ve oda değişiklikleri geçmişe kaydedilir.","Check-ins, checkouts and room changes appear in the history.")}
          </div></DialogDescription>
          {dialog === "room" && (
            <form
              className="grid grid-cols-2 gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void run("save_room", draft);
              }}
            >
              {field(l("شماره اتاق","Oda numarası","Room number"), "number", "text", {
                required: true,
                maxLength: 30,
              })}
              {field(l("طبقه","Kat","Floor"), "floor", "text", { maxLength: 30 })}
              {field(l("نوع اتاق","Oda tipi","Room type"), "room_type", "text", { maxLength: 80 })}
              {field(l("ظرفیت","Kapasite","Capacity"), "capacity", "number", {
                required: true,
                min: 1,
                max: 20,
              })}
              <label className="space-y-1.5 text-sm">
                <span>{l("وضعیت اتاق","Oda durumu","Room status")}</span>
                <select
                  className={input}
                  value={String(draft["condition"])}
                  onChange={(e) => setDraft((d) => ({ ...d, condition: e.target.value }))}
                >
                  {["ready", "dirty", "maintenance"].map((s) => (
                    <option key={s} value={s}>
                      {status(s)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(draft["active"])}
                  onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))}
                />
                {l("فعال","Aktif","Active")}
              </label>
              <div className="col-span-2">
                {field(l("یادداشت داخلی","Dahili not","Internal note"), "note", "text", { maxLength: 500 })}
              </div>
              <Button type="submit" className="col-span-2" disabled={busy}>
                {l("ذخیره اتاق","Odayı kaydet","Save room")}
              </Button>
            </form>
          )}
          {dialog === "stay" && (
            <form
              className="grid grid-cols-2 gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                saveWithBilling("save_stay");
              }}
            >
              <div className="col-span-2">
                {field(l("نام مهمان","Misafir adı","Guest name"), "guest_name", "text", {
                  required: true,
                  minLength: 2,
                  maxLength: 100,
                })}
              </div>
              <GuestIdentityFields value={draft} onChange={patch=>setDraft(d=>({...d,...patch}))}/>
              {field(l("تلفن","Telefon","Phone"), "phone", "tel", { maxLength: 40 })}
              {field(l("تعداد مهمان","Misafir sayısı","Number of guests"), "party_size", "number", {
                required: true,
                min: 1,
                max: 20,
              })}
              <label className="col-span-2 space-y-1.5 text-sm">
                <span>{l("اتاق","Oda","Room")}</span>
                {roomSelect(String(draft["room_id"]), (v) =>
                  setDraft((d) => ({ ...d, room_id: v })),
                )}
              </label>
              {field(l("روز ورود","Giriş tarihi","Arrival date"), "arrival", "date", { required: true })}
              {field(l("روز خروج","Çıkış tarihi","Departure date"), "departure", "date", {
                required: true,
                min: draft["arrival"] ? addDays(String(draft["arrival"]), 1) : today,
              })}
              {billingFields()}
              <div className="col-span-2">
                {field(l("یادداشت داخلی","Dahili not","Internal note"), "note", "text", { maxLength: 2000 })}
              </div>
              <Button type="submit" className="col-span-2" disabled={busy}>
                {l("ذخیره رزرو","Rezervasyonu kaydet","Save reservation")}
              </Button>
            </form>
          )}
          {dialog === "billing" && <form className="grid grid-cols-2 gap-4" onSubmit={e=>{e.preventDefault();saveWithBilling("save_billing");}}>
            {billingFields()}
            <Button type="submit" className="col-span-2" disabled={busy}>{l("ذخیره اطلاعات مالی اقامت","Konaklama ödemesini kaydet","Save stay billing")}</Button>
          </form>}
          {dialog === "detail" && activeStay && (
            <div className="space-y-4">
              <div className={tile}>
                <h3 className="text-xl font-bold">{activeStay.guest_name}</h3>
                <p className="mt-2 text-sm">
                  {l("اتاق","Oda","Room")} {roomName(activeStay.room_id)} · {status(activeStay.status)} ·
                  #{activeStay.code}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {date(activeStay.arrival)} ← {date(activeStay.departure)} ·{" "}
                  {num(activeStay.party_size)} {l("نفر","kişi","guests")}
                </p>
                {activeStay.nationality && <p className="mt-2 text-sm">{l("ملیت","Uyruk","Nationality")}: {countryName(activeStay.nationality,lang)} · {activeStay.document_type === "passport" ? l("پاسپورت","Pasaport","Passport") : l("کارت شناسایی","Kimlik kartı","ID card")} · <b dir="ltr">{activeStay.document_number}</b></p>}
                {activeStay.phone && (
                  <p className="mt-2 text-sm" dir="ltr">
                    {activeStay.phone}
                  </p>
                )}
                {manage && activeStay.status==="checked_in" && <ManualAccess key={activeStay.id} stay={activeStay.id}/>}
                {activeStay.note && <p className="mt-2 text-sm">{activeStay.note}</p>}
              </div>
              {billSummary(activeStay)}
              {manage && <Button variant="outline" onClick={()=>billingForm(activeStay)}>{l("ویرایش نرخ و پرداختی","Ücret ve ödemeyi düzenle","Edit rate and payment")}</Button>}
              <div className="flex flex-wrap gap-2">
                {activeStay.status === "reserved" && (
                  <>
                    <Button
                      onClick={() =>
                        ask(
                          "check_in",
                          { id: activeStay.id, version: activeStay.version },
                          l("ثبت ورود مهمان","Misafir girişini kaydet","Confirm guest check-in"),
                          l("مهمان حضور دارد و اتاق آماده تحویل است؟","Misafir geldi ve oda teslime hazır mı?","Has the guest arrived and is the room ready?"),
                        )
                      }
                    >
                      {l("ثبت ورود","Giriş yap","Check in")}
                    </Button>
                    <Button variant="outline" onClick={() => stayForm(activeStay)}>
                      {l("ویرایش رزرو","Rezervasyonu düzenle","Edit reservation")}
                    </Button>
                    {["cancel", "no_show"].map((a) => (
                      <Button
                        key={a}
                        variant="ghost"
                        onClick={() =>
                          ask(
                            a,
                            { id: activeStay.id, version: activeStay.version },
                            a === "cancel"
                              ? l("لغو رزرو","Rezervasyonu iptal et","Cancel reservation")
                              : l("ثبت عدم مراجعه","Gelmedi olarak işaretle","Mark as no-show"),
                            l("رزرو آزاد می‌شود و سابقه آن باقی می‌ماند.","Oda serbest bırakılır; geçmiş korunur.","The room will be released and its history retained."),
                          )
                        }
                      >
                        {a === "cancel" ? l("لغو","İptal","Cancelled") : l("عدم مراجعه","Gelmedi","No-show")}
                      </Button>
                    ))}
                  </>
                )}
                {activeStay.status === "checked_in" && (
                  <Button
                    onClick={() =>
                      ask(
                        "check_out",
                        { id: activeStay.id, version: activeStay.version },
                        l("ثبت خروج مهمان","Misafir çıkışını kaydet","Confirm guest checkout"),
                        <div className="space-y-3">{billSummary({...activeStay,status:"checked_out",checked_out_at:new Date().toISOString()})}<p>{l("مبلغ برگشتی را جدا تسویه کنید؛ ثبت خروج به معنی پرداخت وجه نیست.","İadeyi ayrıca yapın; çıkış kaydı para iadesi yapmaz.","Settle any refund separately; checkout does not transfer money.")}</p></div>,
                      )
                    }
                  >
                    {l("ثبت خروج","Çıkış yap","Check out")}
                  </Button>
                )}
              </div>
              {activeStay.status === "checked_in" && (
                <>
                  <form
                    className={tile + " space-y-2"}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      void run("extend", {
                        id: activeStay.id,
                        version: activeStay.version,
                        departure: f.get("departure"),
                      });
                    }}
                  >
                    <label className="text-sm">
                      {l("تغییر تاریخ خروج","Çıkış tarihini değiştir","Change departure date")}
                      <input
                        required
                        name="departure"
                        type="date"
                        className={input}
                        defaultValue={activeStay.departure}
                        min={addDays(today, 1)}
                      />
                    </label>
                    <Button size="sm" variant="outline" type="submit" disabled={busy}>
                      {l("ثبت تاریخ جدید","Yeni tarihi kaydet","Save new date")}
                    </Button>
                  </form>
                  <form
                    className={tile + " space-y-2"}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      ask(
                        "move",
                        {
                          id: activeStay.id,
                          version: activeStay.version,
                          room_id: f.get("room_id"),
                        },
                        l("جابه‌جایی اتاق","Oda değişikliği","Room change"),
                        l("اتاق قبلی وارد صف نظافت می‌شود.","Önceki oda temizlik sırasına alınacak.","The previous room will enter the cleaning queue."),
                      );
                    }}
                  >
                    <label className="text-sm">
                      {l("انتقال به اتاق","Yeni oda","New room")}
                      <select name="room_id" className={input} required>
                        <option value="">{l("انتخاب اتاق آماده","Hazır oda seçin","Select a ready room")}</option>
                        {data?.rooms
                          .filter(
                            (r) =>
                              r.active &&
                              r.condition === "ready" &&
                              !r.occupied &&
                              r.id !== activeStay.room_id &&
                              r.capacity >= activeStay.party_size,
                          )
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.number}
                            </option>
                          ))}
                      </select>
                    </label>
                    <Button size="sm" variant="outline" disabled={busy} type="submit">
                      {l("جابه‌جایی","Odayı değiştir","Change room")}
                    </Button>
                  </form>
                </>
              )}
            </div>
          )}
          {dialog === "confirm" && confirm && (
            <div className="flex gap-2">
              <Button disabled={busy} onClick={() => void run(confirm.action, confirm.data)}>
                {l("تأیید","Onayla","Confirm")}
              </Button>
              <Button disabled={busy} variant="outline" onClick={() => setDialog(null)}>
                {l("انصراف","Vazgeç","Cancel")}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
function Legend({ color, text }: { color: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={"h-2 w-2 rounded-full " + color} />
      {text}
    </span>
  );
}
