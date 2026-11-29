import { useState } from "react";
import { Building2, UtensilsCrossed, Coffee, Layers, Check, Save } from "lucide-react";
import { useStore } from "@/lib/store";
import {
  businessOf,
  businessPreset,
  BUSINESS_KINDS,
  BUSINESS_LABELS,
  MODULE_KEYS,
  MODULE_LABELS,
  type Business,
} from "@/lib/business";
import { Button } from "@/components/ui/button";
export function BusinessSetup() {
  const { db, saveBusiness } = useStore();
  const stored = businessOf(db.business);
  const [draft, setDraft] = useState<Business>(stored),
    [baseline, setBaseline] = useState<Business>(stored),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const changed = JSON.stringify(draft) !== JSON.stringify(baseline);
  const icons = { hotel: Building2, restaurant: UtensilsCrossed, cafe: Coffee, mixed: Layers };
  const affected = db.depts.filter(
    (d) => d.configuredActive !== false && !draft.modules.includes(d.kind),
  );
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      await saveBusiness(draft, baseline);
      setBaseline(draft);
      setMessage("نوع کسب‌وکار و ماژول‌ها ذخیره شدند؛ سوابق و منوهای قبلی محفوظ‌اند.");
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setMessage(
        code.includes("business_changed_reload")
          ? "تنظیمات در جای دیگری تغییر کرده است. «خواندن تنظیمات فعلی» را بزنید."
          : code.includes("printing_in_progress")
            ? "یک چاپ در حال ارسال است؛ پس از ثبت نتیجه دوباره ذخیره کنید."
            : code.includes("call_in_progress")
              ? "یک تماس فعال است؛ پس از پایان تماس دوباره ذخیره کنید."
              : code.includes("cleaning_in_progress")
                ? "نظافت در حال انجام است؛ ابتدا کارهای در حال انجام را تعیین تکلیف کنید."
                : code.includes("stay_in_progress")
                  ? "رزرو یا اقامت فعال دارید؛ ابتدا آن را تعیین تکلیف کنید."
                  : "ذخیره انجام نشد؛ اتصال و دسترسی نصب را بررسی کنید.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="rounded-3xl border border-border bg-card p-5 sm:p-7 space-y-6"
      aria-label="نوع کسب‌وکار و ماژول‌ها"
    >
      <div>
        <p className="text-xs text-primary mb-2">پیکربندی این نصب</p>
        <h2 className="text-2xl font-bold">مجموعهٔ شما چه خدماتی ارائه می‌کند؟</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          نوع کسب‌وکار، پیشنهاد اولیهٔ ماژول‌ها را مشخص می‌کند. پیش از ذخیره می‌توانید هر ماژول را
          جداگانه انتخاب کنید.
        </p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {BUSINESS_KINDS.map((k) => {
          const Icon = icons[k];
          return (
            <button
              type="button"
              key={k}
              disabled={busy}
              aria-pressed={draft.kind === k}
              onClick={() => {
                setDraft(businessPreset(k));
                setMessage("");
              }}
              className={`rounded-2xl border p-4 text-start transition-colors motion-reduce:transition-none ${draft.kind === k ? "border-primary bg-primary/10" : "border-border hover:bg-muted"}`}
            >
              <Icon className="size-6 mb-3 text-primary" />
              <span className="text-sm font-semibold">{BUSINESS_LABELS[k]}</span>
              {draft.kind === k && <Check className="inline size-4 ms-2" />}
            </button>
          );
        })}
      </div>
      <label className="block text-sm font-medium">
        شناسهٔ محل ارائهٔ خدمت
        <select
          aria-label="محل ارائه خدمت"
          className="mt-2 block w-full rounded-xl border bg-background p-3"
          disabled={busy}
          value={draft.location}
          onChange={(e) => setDraft({ ...draft, location: e.target.value as Business["location"] })}
        >
          <option value="room">اتاق — خدمات اقامتی</option>
          <option value="table">میز — رستوران و کافه</option>
          <option value="counter">محل تحویل — سفارش حضوری و خدمات دیگر</option>
        </select>
      </label>
      <div>
        <h3 className="font-semibold">ماژول‌های قابل ارائه در این نصب</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          حساب‌ها، سفارش‌ها، صندوق و سوابق مالی هستهٔ مشترک‌اند. ماژول‌های زیر فقط با دسترسی
          سوپرادمین تغییر می‌کنند.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {MODULE_KEYS.map((k) => (
            <label
              key={k}
              className={`flex items-center gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${draft.modules.includes(k) ? "border-primary/40 bg-primary/5" : "bg-muted/20"}`}
            >
              <input
                type="checkbox"
                className="size-4 accent-primary"
                disabled={busy}
                checked={draft.modules.includes(k)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    modules: e.target.checked
                      ? [...draft.modules, k]
                      : draft.modules.filter((x) => x !== k),
                  })
                }
              />
              <span className="text-sm">{MODULE_LABELS[k]}</span>
            </label>
          ))}
        </div>
      </div>
      {changed && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          تغییرات هنوز ذخیره نشده‌اند.{" "}
          {affected.length > 0 && (
            <span>
              بخش‌های {affected.map((d) => d.name.fa || d.name.en).join("، ")} برای سفارش جدید نمایش
              داده نمی‌شوند.{" "}
            </span>
          )}
          داده‌ها پاک نمی‌شوند؛ با فعال‌کردن دوبارهٔ ماژول در دسترس خواهند بود.
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={
            busy ||
            !changed ||
            !draft.modules.some((k) =>
              [
                "restaurant",
                "cafe",
                "lounge",
                "reception",
                "housekeeping",
                "laundry",
                "spa",
                "halls",
                "custom",
              ].includes(k),
            )
          }
          onClick={() => void save()}
        >
          <Save className="size-4" />
          {busy ? "در حال ذخیره…" : "ذخیره نوع کسب‌وکار و ماژول‌ها"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setDraft(stored);
            setBaseline(stored);
            setMessage("");
          }}
        >
          خواندن تنظیمات فعلی
        </Button>
      </div>
      {message && (
        <p role="status" className="rounded-xl bg-muted p-3 text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
