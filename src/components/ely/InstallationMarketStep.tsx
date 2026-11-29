import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { IR_MARKET, TR_MARKET, marketRules, type Market } from "@/lib/market";
import { Button } from "@/components/ui/button";

export function InstallationMarketStep() {
  const { ready, me, loadInstallation, saveInstallation } = useStore();
  const [current, setCurrent] = useState<Market | null>(null),
    [draft, setDraft] = useState<Market>(IR_MARKET),
    [locked, setLocked] = useState(false),
    [reprice, setReprice] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!ready || !me) return;
    let alive = true;
    loadInstallation()
      .then((r) => {
        if (alive) {
          setCurrent(r.market);
          setDraft(r.market);
          setLocked(r.locked);
        }
      })
      .catch(() => {
        if (alive) setError("این حساب دسترسی نصب و تنظیم کشور ندارد یا سرویس در دسترس نیست.");
      });
    return () => {
      alive = false;
    };
  }, [ready, me?.id]);
  if (!ready) return <p className="p-8">در حال بررسی دسترسی…</p>;
  if (!me)
    return (
      <main dir="rtl" className="mx-auto max-w-xl p-8">
        <h1 className="text-xl font-bold">تنظیمات نصب ELY</h1>
        <p className="my-4">ابتدا با حساب مجاز نصب وارد شوید.</p>
        <Link to="/login">ورود به حساب</Link>
      </main>
    );
  const rules = marketRules(draft),
    changed = current?.country !== draft.country;
  const field = "mt-2 w-full rounded-lg border border-input bg-background p-3";
  return (
    <main dir="rtl" className="space-y-5">
      {error && (
        <p role="alert" className="rounded-xl border border-destructive p-4 text-destructive">
          {error}
        </p>
      )}
      {current && (
        <form
          className="space-y-6"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            setSaved(false);
            try {
              await saveInstallation(draft, reprice);
              const r = await loadInstallation();
              setCurrent(r.market);
              setDraft(r.market);
              setLocked(r.locked);
              setReprice(false);
              setSaved(true);
            } catch {
              setError(
                "ذخیره انجام نشد. اگر سفارش یا شیفت ثبت شده باشد، کشور قابل تغییر نیست. اتصال و دسترسی نصب را بررسی کنید.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="space-y-5">
            <label className="block">
              کشور فعالیت
              <select
                aria-label="کشور فعالیت"
                className={field}
                disabled={locked}
                value={draft.country}
                onChange={(e) => {
                  setDraft(e.target.value === "TR" ? TR_MARKET : IR_MARKET);
                  setSaved(false);
                }}
              >
                <option value="IR">ایران</option>
                <option value="TR">ترکیه</option>
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                زبان عملیاتی و چاپ
                <select
                  className={field}
                  value={draft.staffLanguage}
                  onChange={(e) =>
                    setDraft({ ...draft, staffLanguage: e.target.value as Market["staffLanguage"] })
                  }
                >
                  <option value="fa">فارسی</option>
                  <option value="tr">Türkçe</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label>
                تقویم نمایش
                <select
                  className={field}
                  value={draft.calendar}
                  onChange={(e) =>
                    setDraft({ ...draft, calendar: e.target.value as Market["calendar"] })
                  }
                >
                  <option value="persian">هجری شمسی</option>
                  <option value="gregory">میلادی</option>
                </select>
              </label>
            </div>
            <label className="block">
              شروع روز کاری
              <input
                className={field}
                type="time"
                min="00:00"
                max="12:00"
                value={`${String(Math.floor(draft.dayCutoffMinutes / 60)).padStart(2, "0")}:${String(draft.dayCutoffMinutes % 60).padStart(2, "0")}`}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(":").map(Number);
                  if (h !== undefined && m !== undefined)
                    setDraft({ ...draft, dayCutoffMinutes: h * 60 + m });
                }}
                required
              />
            </label>
            <p className="text-sm text-muted-foreground">
              شیفت‌های قبل از این ساعت به روز کاری قبل تعلق دارند. تاریخ شیفت‌های ثبت‌شده تغییر
              نمی‌کند.
            </p>
            <div className="rounded-xl bg-muted p-4 text-sm">
              {rules.country === "IR"
                ? "تومان · زمان تهران · بدون اعشار"
                : "لیر ترکیه · زمان استانبول · دو رقم اعشار"}
            </div>
            {locked && (
              <p className="text-sm text-muted-foreground">
                کشور به دلیل وجود سفارش یا شیفت قفل است؛ سوابق مالی تغییر نمی‌کنند.
              </p>
            )}
          </fieldset>
          {changed && (
            <label className="flex items-start gap-3 rounded-xl border border-warning p-4 text-sm leading-7">
              <input
                className="mt-2"
                type="checkbox"
                checked={reprice}
                onChange={(e) => setReprice(e.target.checked)}
              />
              قیمت‌ها و نرخ ارز قبلی آرشیو شوند و قیمت‌های نمونهٔ کشور جدید برای غذاها و خدمات
              شناخته‌شده جایگزین شوند. اقلام اختصاصیِ بدون قیمت نمونه، غیرفعال می‌مانند تا مدیر
              قیمت‌گذاری کند.
            </label>
          )}
          <p className="text-sm text-muted-foreground">
            این تنظیمات جایگزین بررسی ترجمهٔ منو، اتصال چاپگر و آزمون صندوق هنگام تحویل هتل نیست.
            ارز مهمان و کشور غذاها مستقل‌اند.
          </p>
          <Button type="submit" disabled={busy || (changed && !reprice)}>
            {busy ? "در حال ذخیره…" : "ذخیرهٔ تنظیمات نصب"}
          </Button>
          {saved && (
            <p role="status" className="text-primary">
              تنظیمات ذخیره شد. قیمت‌های نمونهٔ کشور انتخابی آماده‌اند و مدیر می‌تواند آن‌ها را
              ویرایش کند. اقلام اختصاصیِ بدون قیمت نمونه نیازمند قیمت‌گذاری‌اند.
            </p>
          )}
        </form>
      )}
    </main>
  );
}
