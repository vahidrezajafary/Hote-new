import { PanelActivity } from "@/components/ely/PanelActivity";
const ReceptionAccessPanel = lazy(() => import("@/components/ely/ReceptionAccessPanel").then(m => ({ default: m.ReceptionAccessPanel })));
const AccommodationPanel = lazy(() => import("@/components/ely/AccommodationPanel").then(m => ({ default: m.AccommodationPanel })));
import {moduleEnabled} from "@/lib/business";
const BusinessSetup = lazy(() => import("@/components/ely/BusinessSetup").then(m => ({ default: m.BusinessSetup })));
import {businessOf,BUSINESS_LABELS,MODULE_LABELS} from "@/lib/business";
const SecureLinkTab = lazy(() => import("@/components/ely/SecureLinkTab").then(m => ({ default: m.SecureLinkTab })));
import { useLang } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Download, ShieldCheck } from "lucide-react";
import { useStore } from "@/lib/store";
import { marketRules } from "@/lib/market";
import {
  SETUP_STEPS,
  HANDOVER_CHECKS,
  EMPTY_SETUP,
  handoverConfirmed,
  type SetupState,
} from "@/lib/setup-rules";
import type { apiSetupLoad } from "@/lib/setup.functions";
import { Button } from "@/components/ui/button";
const InstallationMarketStep = lazy(() => import("@/components/ely/InstallationMarketStep").then(m => ({ default: m.InstallationMarketStep })));
const HotelSettingsTab = lazy(() => import("@/components/ely/HotelSettingsTab").then(m => ({ default: m.HotelSettingsTab })));
const DepartmentsManager = lazy(() => import("@/components/ely/DepartmentsManager").then(m => ({ default: m.DepartmentsManager })));
const MenuManager = lazy(() => import("@/components/ely/MenuManager").then(m => ({ default: m.MenuManager })));
const AccountManager = lazy(() => import("@/components/ely/AccountManager").then(m => ({ default: m.AccountManager })));
const AISettingsTab = lazy(() => import("@/components/ely/AISettingsTab").then(m => ({ default: m.AISettingsTab })));
const CurrencyRates = lazy(() => import("@/components/ely/CurrencyRates").then(m => ({ default: m.CurrencyRates })));
const PrintersTab = lazy(() => import("@/components/ely/PrintersTab").then(m => ({ default: m.PrintersTab })));
const DeploymentTab = lazy(() => import("@/components/ely/DeploymentTab").then(m => ({ default: m.DeploymentTab })));
const HomeSlidesTab = lazy(() => import("@/components/ely/HomeSlidesTab").then(m => ({ default: m.HomeSlidesTab })));
export const Route = createFileRoute("/super-admin")({ component: Installation });
type Review = Awaited<ReturnType<typeof apiSetupLoad>>;
const hints = [
  "کشور را انتخاب و ذخیره کنید؛ واحد پول، منطقهٔ زمانی، زبان کارکنان و تقویم از همان کشور تنظیم می‌شود.",
  "نام، تلفن، نشانی و نشان مجموعه را ثبت کنید. این اطلاعات در برنامه و رسیدها استفاده می‌شوند.",
  "بخش‌های قابل ارائه را فعال کنید و برای هر بخش، منو را از کتابخانه انتخاب کنید. قیمت‌های نمونه قابل ویرایش‌اند.",
  "حساب مدیر مجموعه و کارکنان را بسازید. حساب مدیر مجموعه، دسترسی نصب دریافت نمی‌کند.",
  "زبان‌های مهمان مستقل از کشور مجموعه‌اند. نرخ ارز برای نمایش مبلغ به مهمان است؛ صندوق با پول کشور کار می‌کند.",
  "چاپگر، هوش مصنوعی و دامنه را همین‌جا تنظیم کنید. پرداخت این نسخه نقدی و کارت‌خوان است.",
  "تنظیمات ذخیره‌شده بررسی می‌شوند. آزمون‌های عملی را فقط پس از انجام، تأیید کنید.",
];
// Keep visited editors mounted so navigation does not discard unsaved form input.
function Pages({ active, children }: { active: number; children: ReactNode[] }) {
  const [visited, setVisited] = useState<number[]>([active]);
  useEffect(() => setVisited((v) => (v.includes(active) ? v : [...v, active])), [active]);
  return (
    <>
      {children.map(
        (child, i) =>
          (visited.includes(i) || i === active) && (
            <PanelActivity key={i} active={i === active}>
              <Suspense fallback={<p role="status" className="p-4 text-sm">در حال بارگذاری بخش…</p>}>{child}</Suspense>
            </PanelActivity>
          ),
      )}
    </>
  );
}
function Installation() {
  const { ready, me, launch, db, loadSetup, saveSetup, refresh } = useStore();
  const { lang, setLang } = useLang();
  useEffect(() => {
    if (ready && me && lang !== "fa") setLang("fa");
  }, [ready, me?.id, lang, setLang]);
  const [review, setReview] = useState<Review | null>(null),
    [state, setState] = useState<SetupState>(EMPTY_SETUP);
  const [step, setStep] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!ready || !me) return;
    let alive = true;
    setReview(null);
    loadSetup()
      .then((r) => {
        if (alive) {
          setReview(r);
          setState(r.stale ? { ...r.state, checks: EMPTY_SETUP.checks } : r.state);
          setStep(r.state.step);
          setError("");
        }
      })
      .catch(() => {
        if (alive) setError("دسترسی نصب تأیید نشد یا ارتباط با سرویس برقرار نیست.");
      });
    return () => {
      alive = false;
    };
  }, [ready, me?.id, retry]);
  const refreshReview = async () => {
    const r = await loadSetup();
    setReview(r);
    if (r.revision !== review?.revision) setState((s) => ({ ...s, checks: EMPTY_SETUP.checks }));
    return r;
  };
  const navigate = async (next: number) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await saveSetup({ ...state, step: next }, false, review?.revision ?? "");
      if (next === 6) await refreshReview();
      setStep(next);
      setState((s) => ({ ...s, step: next }));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError(
        "پیشرفت ذخیره نشد. اتصال را بررسی و دوباره تلاش کنید؛ اطلاعات فرم‌ها باقی مانده‌اند.",
      );
    } finally {
      setBusy(false);
    }
  };
  const save = async (finish: boolean) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await saveSetup({ ...state, step }, finish, review?.revision ?? "");
      const result = await loadSetup();
      setReview(result);
      setState(result.state);
      await refresh();
      setNotice(
        finish
          ? "راه‌اندازی کامل شد؛ برنامه برای مهمان و کارکنان باز است. گزارش نصب را می‌توانید دریافت کنید."
          : "پیشرفت و یادداشت‌های راه‌اندازی ذخیره شد.",
      );
    } catch {
      setError(
        "ثبت انجام نشد. وضعیت را دوباره بررسی کنید؛ ممکن است تنظیمات تغییر کرده یا بررسی‌ها کامل نشده باشند.",
      );
    } finally {
      setBusy(false);
    }
  };
  const rules = marketRules(db.market);
  const download = async () => {
    setBusy(true);
    setError("");
    try {
      const review = await refreshReview();
      const reportMarket = marketRules(review.summary.market);
      const lines = [
        "ELY — گزارش راه‌اندازی مجموعه",
        review.summary.hotelName,
        `نوع کسب‌وکار: ${BUSINESS_LABELS[review.summary.business.kind]}`,
        `ماژول‌ها: ${review.summary.business.modules.map(k=>MODULE_LABELS[k]).join("، ")}`,
        `کشور: ${reportMarket.country === "IR" ? "ایران" : "ترکیه"} | پول: ${reportMarket.country === "IR" ? "تومان" : "لیر"} | زمان: ${reportMarket.timeZone}`,
        `زبان کارکنان: ${{ fa: "فارسی", tr: "ترکی", en: "انگلیسی" }[reportMarket.staffLanguage]} | تقویم: ${reportMarket.calendar === "persian" ? "شمسی" : "میلادی"}`,
        `تلفن: ${review.summary.phone}`,
        `نشانی: ${review.summary.address}`,
        `وضعیت: ${review.completedAt && !review.stale ? "تحویل ثبت‌شده" : "نیازمند بررسی"}`,
        `تاریخ تحویل: ${review.completedAt ?? "—"}`,
        "",
        ...review.readiness.map((r) => `${r.ok ? "✓" : "!"} ${r.label}`),
        "",
        "تأییدهای نصاب:",
        ...Object.entries(HANDOVER_CHECKS).map(
          ([k, v]) => `${review.state.checks[k as keyof typeof HANDOVER_CHECKS] ? "✓" : "—"} ${v}`,
        ),
        `چاپ: ${{ pdf: "PDF بررسی‌شده", connected: "چاپگر آزمایش‌شده", later: "برای بعد" }[review.state.printer]} | دسترسی: ${review.state.access === "local" ? "شبکه محلی" : "دامنه و HTTPS آزمایش‌شده"} | هوش مصنوعی: ${review.state.ai === "later" ? "آزمایش نشده" : "آزمایش‌شده"}`,
        "یادداشت:",
        review.state.notes,
      ];
      const url = URL.createObjectURL(
        new Blob(["\uFEFF" + lines.join("\n")], { type: "text/plain;charset=utf-8" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "ELY-installation-report.txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("دریافت گزارش ناموفق بود. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  };
  if (!ready)
    return (
      <p dir="rtl" className="p-8">
        در حال بررسی دسترسی…
      </p>
    );
  if (!me || !launch?.installer)
    return (
      <main dir="rtl" className="app-surface mx-auto my-12 max-w-xl space-y-5 p-8">
        <h1 className="text-2xl font-bold">راه‌اندازی مجموعه</h1>
        <p>با حساب مجاز نصب وارد شوید.</p>
        <Button asChild><Link to="/login" search={{ installer: true }}>ورود مسئول نصب</Link></Button>
      </main>
    );
  return (
    <div dir="rtl" className="setup-workspace min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-primary/15 p-3 text-primary">
              <ShieldCheck />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">ELY · سوپرادمین</p>
              <h1 className="text-xl font-bold">راه‌اندازی مجموعه</h1>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span>{rules.country === "IR" ? "ایران · تومان" : "ترکیه · لیر"}</span>
            <Link to="/admin" className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 font-medium hover:bg-accent">
              پنل مجموعه
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1320px] p-4 pb-8 sm:p-6">
        {review?.activatedAt && <p role="status" className="mb-5 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm text-primary">برنامه فعال است و مهمان و کارکنان به آن دسترسی دارند. ویرایش تنظیمات، برنامه را دوباره نمی‌بندد.</p>}
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-destructive p-4 text-destructive"
          >
            {error}
            {!review && (
              <Button variant="outline" className="ms-3" onClick={() => setRetry((n) => n + 1)}>
                تلاش دوباره
              </Button>
            )}
          </div>
        )}
        {!review && !error && <p>در حال دریافت وضعیت نصب…</p>}
        {review && (
          <div className="grid items-start gap-5 lg:grid-cols-[256px_minmax(0,1fr)]">
            <aside className="setup-navigation min-w-0 space-y-4 lg:sticky lg:top-5">
              <nav aria-label="مراحل راه‌اندازی" className="setup-step-list flex gap-2 overflow-x-auto pb-2 lg:grid lg:grid-cols-1 lg:pb-0">
                {SETUP_STEPS.map((label, i) => (
                  <button
                    key={label}
                    disabled={busy}
                    onClick={() => void navigate(i)}
                    aria-current={step === i ? "step" : undefined}
                    className={`flex min-h-14 shrink-0 items-center gap-3 rounded-xl border p-3 text-start text-sm font-medium transition-colors disabled:opacity-60 lg:w-full ${step === i ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary/50"}`}
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-current text-xs">
                      {i + 1}
                    </span>
                    {label}
                  </button>
                ))}
              </nav>
              <div className="rounded-xl border border-border bg-card p-4 text-xs leading-6 text-muted-foreground">
                ذخیرهٔ هر فرم، همان بخش را اعمال می‌کند. جابه‌جایی بین مراحل فقط جای ادامهٔ کار را
                ذخیره می‌کند؛ پیش از خروج از صفحه، تغییرات فرم‌ها را ذخیره کنید.
              </div>
              <p className="text-xs text-muted-foreground">
                {review.completedAt
                  ? review.stale
                    ? "تنظیمات پس از تحویل تغییر کرده‌اند؛ بررسی مجدد لازم است."
                    : "تحویل نصب ثبت شده است."
                  : "راه‌اندازی در حال انجام"}
              </p>
            </aside>
            <div className="min-w-0 space-y-5">
              <section className="app-surface border-s-4 border-s-primary p-5 sm:p-7">
                <p className="mb-2 text-sm font-semibold text-primary">مرحلهٔ {step + 1} از ۷</p>
                <h2 className="text-2xl font-bold">{SETUP_STEPS[step]}</h2>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{hints[step]}</p>
              </section>
              <section className="setup-editor app-surface p-4 sm:p-6">
                <Pages key={rules.country} active={step}>
                  {[
                    <div key="market" className="space-y-6"><BusinessSetup/><InstallationMarketStep /></div>,
                    <div key="hotel" className="space-y-6">
                      <HotelSettingsTab />
                      <details className="rounded-xl border border-border p-4">
                        <summary className="cursor-pointer font-medium">
                          محتوا و اسلایدهای صفحهٔ اصلی
                        </summary>
                        <div className="pt-5">
                          <HomeSlidesTab />
                        </div>
                      </details>
                    </div>,
                    <ServiceStep key="services" />,
                    <AccountManager key="accounts" setup />,
                    <div key="guests" className="space-y-6">
                      <AISettingsTab section="languages" />
                      <details className="rounded-xl border border-border p-4">
                        <summary className="cursor-pointer font-medium">
                          نرخ ارز و نمایش مبلغ به مهمان
                        </summary>
                        <div className="pt-5">
                          <CurrencyRates />
                        </div>
                      </details>
                    </div>,
                    <ConnectionStep key="connections" />,
                    <div key="review" className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h3 className="font-semibold">بررسی تنظیمات ذخیره‌شده</h3>
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            setError("");
                            try {
                              await refreshReview();
                            } catch {
                              setError("دریافت وضعیت ناموفق بود.");
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          بررسی دوباره
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {review.readiness.map((r) => (
                          <button
                            key={r.id}
                            onClick={() => void navigate(r.step)}
                            className="flex items-center gap-3 rounded-xl border border-border p-4 text-start text-sm"
                          >
                            <span className={r.ok ? "text-primary" : "text-destructive"}>
                              {r.ok ? <Check size={18} /> : "!"}
                            </span>
                            <span>
                              {r.label}
                              <small className="mt-1 block text-muted-foreground">
                                {r.ok ? "ثبت شده" : "نیازمند تکمیل"}
                              </small>
                            </span>
                          </button>
                        ))}
                      </div>
                      <p className="rounded-xl bg-muted p-4 text-sm leading-7">
                        {review.sampleCount} قلم با قیمت نمونه مشخص شده است. مدیر باید قیمت‌های مورد
                        تأیید هتل را بررسی کند. این بررسی خودکار، آزمون پرداخت یا اتصال تجهیزات
                        انجام نمی‌دهد.
                      </p>
                      <fieldset className="space-y-4">
                        <legend className="mb-4 font-semibold">
                          آزمون‌های انجام‌شده توسط نصاب
                        </legend>
                        {Object.entries(HANDOVER_CHECKS).map(([key, label]) => (
                          <label key={key} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-border p-3 text-sm leading-7 hover:bg-muted">
                            <input
                              className="mt-1 h-5 w-5 shrink-0 accent-primary"
                              type="checkbox"
                              checked={state.checks[key as keyof typeof HANDOVER_CHECKS]}
                              onChange={(e) =>
                                setState((s) => ({
                                  ...s,
                                  checks: { ...s.checks, [key]: e.target.checked },
                                }))
                              }
                            />
                            {label}
                          </label>
                        ))}
                      </fieldset>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <SelectField
                          label="وضعیت چاپ"
                          value={state.printer}
                          options={{
                            pdf: "خروجی PDF بررسی شده",
                            connected: "چاپگر متصل و آزمایش شده",
                            later: "اتصال چاپگر برای بعد",
                          }}
                          change={(v) =>
                            setState((s) => ({ ...s, printer: v as SetupState["printer"] }))
                          }
                        />
                        <SelectField
                          label="دسترسی به برنامه"
                          value={state.access}
                          options={{
                            local: "نصب محلی / شبکهٔ هتل",
                            https: "دامنه و HTTPS آزمایش شده",
                          }}
                          change={(v) =>
                            setState((s) => ({ ...s, access: v as SetupState["access"] }))
                          }
                        />
                        <SelectField
                          label="هوش مصنوعی"
                          value={state.ai}
                          options={{
                            later: "هنوز آزمایش نشده",
                            verified: "اتصال و مکالمه آزمایش شده",
                          }}
                          change={(v) => setState((s) => ({ ...s, ai: v as SetupState["ai"] }))}
                        />
                      </div>
                      <label className="block space-y-2 text-sm">
                        یادداشت تحویل و کارهای باقی‌مانده
                        <textarea
                          className="min-h-28 w-full rounded-xl border border-input bg-background p-3"
                          maxLength={2000}
                          value={state.notes}
                          onChange={(e) => setState((s) => ({ ...s, notes: e.target.value }))}
                        />
                      </label>
                      <p className="text-xs leading-6 text-muted-foreground">
                        وضعیت تجهیزات و آزمون‌ها، اظهار نصاب است و همراه گزارش ذخیره می‌شود. موارد
                        موکول‌شده به بعد به معنی انجام‌شدن نیستند.
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <Button
                          disabled={
                            busy || !handoverConfirmed(state) || review.readiness.some((r) => !r.ok)
                          }
                          onClick={() => void save(true)}
                        >
                          <ShieldCheck />
                          {review.activatedAt ? "ثبت بررسی مجدد" : "تکمیل راه‌اندازی و بازکردن برنامه"}
                        </Button>
                        <Button variant="outline" disabled={busy} onClick={download}>
                          <Download />
                          دریافت گزارش نصب
                        </Button>
                      </div>
                    </div>,
                  ]}
                </Pages>
              </section>
              {notice && (
                <p role="status" className="rounded-xl bg-primary/10 p-4 text-sm text-primary">
                  {notice}
                </p>
              )}
              <footer className="setup-save-bar sticky bottom-0 z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3 shadow-lg sm:p-4">
                <Button
                  variant="outline"
                  disabled={busy || step === 0}
                  onClick={() => void navigate(step - 1)}
                >
                  <ChevronRight />
                  قبلی
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => void save(false)}>
                  {busy ? "در حال ذخیره…" : "ذخیرهٔ پیشرفت"}
                </Button>
                <Button disabled={busy || step === 6} onClick={() => void navigate(step + 1)}>
                  مرحلهٔ بعد
                  <ChevronLeft />
                </Button>
              </footer>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
function SelectField({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  change: (v: string) => void;
}) {
  return (
    <label className="space-y-2 text-sm">
      {label}
      <select
        className="w-full rounded-xl border border-input bg-background p-3"
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {Object.entries(options).map(([v, text]) => (
          <option value={v} key={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
function ServiceStep() {
  const { db } = useStore();
  const [section, setSection] = useState(0),
    [dept, setDept] = useState(db.depts[0]?.id ?? "");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button variant={section === 0 ? "default" : "outline"} onClick={() => setSection(0)}>
          بخش‌های مجموعه
        </Button>
        <Button variant={section === 1 ? "default" : "outline"} onClick={() => setSection(1)}>
          منو و قیمت‌ها
        </Button>
      </div>
      {moduleEnabled(db.business,'accommodation')&&<Button variant={section===2?'default':'outline'} onClick={()=>setSection(2)}>اتاق و اقامت</Button>}
      <Pages active={section}>
        {[
          <DepartmentsManager
            key="departments"
            onMenu={(id) => {
              setDept(id);
              setSection(1);
            }}
          />,
          <div key="menu" className="space-y-5">
            <SelectField
              label="انتخاب بخش"
              value={dept}
              options={Object.fromEntries(
                db.depts.map((d) => [d.id, d.name[db.market?.staffLanguage ?? "fa"] || d.name.fa]),
              )}
              change={setDept}
            />
            {db.depts.some((d) => d.id === dept) && <MenuManager key={dept} deptId={dept} />}
          </div>,
          <AccommodationPanel key="rooms" initialTab="rooms"/>,
        ]}
      </Pages>
    </div>
  );
}
function ConnectionStep() {
  const {db}=useStore();
  const [active, setActive] = useState(0);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {["چاپگر و رسید", "هوش مصنوعی", "دامنه و HTTPS", "اتصال امن اینترنت",...(db.market?.country==='IR'?["پیامک"]:[])].map((label, i) => (
          <Button
            variant={i === active ? "default" : "outline"}
            key={label}
            onClick={() => setActive(i)}
          >
            {label}
          </Button>
        ))}
      </div>
      <Pages active={active}>
        {[
          <PrintersTab key="printers" />,
          <AISettingsTab key="ai" section="key" />,
          <DeploymentTab key="domain" />,
          <SecureLinkTab key="secure-link" />,
          ...(db.market?.country==='IR'?[<ReceptionAccessPanel key="sms" initialTab="settings"/>]:[]),
        ]}
      </Pages>
    </div>
  );
}
