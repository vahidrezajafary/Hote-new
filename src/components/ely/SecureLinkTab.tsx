import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { apiSecureLink } from "@/lib/secure-link.functions";
import { Button } from "@/components/ui/button";
export function SecureLinkTab() {
  const { token } = useStore(),
    { lang } = useLang(),
    call = useServerFn(apiSecureLink);
  const tr = lang === "tr";
  const txt = (fa: string, t: string) => (tr ? t : fa);
  const [config, setConfig] = useState(""),
    [state, setState] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function run(action: "status" | "save" | "connect" | "disconnect" | "test", quiet = false) {
    if (!token) return;
    setBusy(true);
    if (!quiet) setMessage("");
    try {
      const r = await call({ data: { token, action, ...(action === "save" ? { config } : {}) } });
      setState(r);
      if (action === "save") {
        setConfig("");
        setMessage(
          txt(
            "کانفیگ بررسی و ذخیره شد. برای استفاده «اتصال» را بزنید.",
            "Yapılandırma kaydedildi. Bağlan düğmesine basın.",
          ),
        );
      }
    } catch {
      if (!quiet)
        setMessage(
          txt(
            "عملیات انجام نشد؛ قالب کانفیگ یا دسترسی سرویس را بررسی کنید.",
            "İşlem başarısız. Yapılandırmayı ve hizmeti kontrol edin.",
          ),
        );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run("status", true);
  }, [token]);
  const labels: Record<string, string> = {
    saved: txt("ذخیره تنظیمات", "Kaydedildi"),
    started: txt("سرویس شروع شد", "Hizmet başladı"),
    disconnected: txt("سرویس قطع شد", "Bağlantı kesildi"),
    direct: txt("مسیر مستقیم", "Doğrudan bağlantı"),
    test_ok: txt("تست دسترسی موفق", "Test başarılı"),
    test_failed: txt("تست دسترسی ناموفق", "Test başarısız"),
    restore_failed: txt("بازیابی اتصال ناموفق", "Geri yükleme başarısız"),
  };
  return (
    <section className="admin-tile space-y-4 rounded-2xl border p-5">
      <h2 className="text-xl font-bold">
        {txt("اتصال امن اینترنت", "Güvenli internet bağlantısı")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {txt(
          "ویژهٔ ارتباط هوش مصنوعی؛ شبکهٔ داخلی و چاپگرها مستقیم می‌مانند. تنظیمات پس از راه‌اندازی مجدد حفظ می‌شوند.",
          "Yapay zekâ bağlantısı içindir. Yerel ağ ve yazıcılar doğrudan bağlanır. Ayarlar yeniden başlatmada korunur.",
        )}
      </p>
      <div className="rounded-xl bg-muted p-3">
        {!state?.available
          ? txt("سرویس در دسترس نیست", "Hizmet kullanılamıyor")
          : state.enabled
            ? state.running
              ? txt("سرویس فعال؛ برای تأیید دسترسی تست کنید", "Hizmet etkin; erişimi test edin")
              : txt("اتصال قطع؛ در انتظار بازیابی", "Bağlantı kesildi; yeniden deneniyor")
            : txt("مسیر مستقیم فعال است", "Doğrudan bağlantı etkin")}
      </div>
      <label className="inline-flex cursor-pointer items-center rounded-xl border bg-muted px-4 py-3 text-sm focus-within:ring-2 focus-within:ring-primary">
        {txt("انتخاب فایل کانفیگ (.txt / .json)", "Yapılandırma dosyası seç (.txt / .json)")}
        <input
          type="file"
          accept=".txt,.json,text/plain,application/json"
          disabled={busy}
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 65536) {
              setMessage(txt("حداکثر حجم فایل ۶۴ کیلوبایت است.", "En fazla 64 KB."));
              return;
            }
            const input=e.target;
            try { setConfig(await f.text()); setMessage(txt("فایل خوانده شد؛ برای ثبت، ذخیره کانفیگ را بزنید.","Dosya okundu; kaydet düğmesine basın.")); }
            catch { setMessage(txt("خواندن فایل ممکن نشد.","Dosya okunamadı.")); }
            input.value = "";
          }}
        />
      </label>
      <textarea
        aria-label={txt("متن کانفیگ", "Yapılandırma metni")}
        value={config}
        onChange={(e) => setConfig(e.target.value)}
        maxLength={65536}
        rows={5}
        dir="ltr"
        spellCheck={false}
        autoComplete="off"
        className="w-full rounded-xl border bg-background p-3 font-mono text-sm"
        placeholder={txt(
          "متن JSON یا لینک اتصال را اینجا جای‌گذاری کنید",
          "JSON veya bağlantı metnini buraya yapıştırın",
        )}
      />
      <p className="text-xs text-muted-foreground">
        {txt(
          "فایل JSON با یک اتصال خروجی، یا لینک VLESS و Trojan پذیرفته می‌شود. لینک اشتراک و چند کانفیگ هم‌زمان پشتیبانی نمی‌شود.",
          "Tek çıkışlı JSON veya VLESS/Trojan bağlantısı kabul edilir. Abonelik ve çoklu profil desteklenmez.",
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {(["save", "connect", "disconnect", "test", "status"] as const).map((a, i) => (
          <Button
            type="button"
            key={a}
            disabled={
              busy ||
              (a === "save" && !config.trim()) ||
              (["connect", "disconnect"].includes(a) && !state?.configured)
            }
            onClick={() => void run(a)}
          >
            {
              [
                txt("ذخیره کانفیگ", "Kaydet"),
                txt("اتصال", "Bağlan"),
                txt("قطع اتصال", "Bağlantıyı kes"),
                txt("تست دسترسی", "Erişimi test et"),
                txt("تازه‌سازی وضعیت", "Durumu yenile"),
              ][i]
            }
          </Button>
        ))}
      </div>
      {busy && <p role="status" className="text-sm text-muted-foreground">{txt("در حال بررسی…", "Kontrol ediliyor…")}</p>}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {state?.lastTest && (
        <div className="rounded-xl border p-3" role="status">
          {state.lastTest.ok
            ? txt("دسترسی امن به سرویس مقصد برقرار است", "Hedefe güvenli erişim başarılı")
            : txt("دسترسی برقرار نشد", "Erişim başarısız")}{" "}
          ·{" "}
          {state.lastTest.route === "secure"
            ? txt("مسیر امن", "Güvenli yol")
            : txt("مسیر مستقیم", "Doğrudan yol")}{" "}
          {state.lastTest.ms !== undefined && `· ${state.lastTest.ms} ms`}
          <p className="text-xs">
            {txt(
              "این تست اتصال TLS را بررسی می‌کند؛ اعتبار حساب هوش مصنوعی جداگانه بررسی می‌شود.",
              "Bu test TLS erişimini ölçer; yapay zekâ hesabı ayrıca doğrulanır.",
            )}
          </p>
        </div>
      )}
      <details>
        <summary>{txt("سوابق اتصال", "Bağlantı geçmişi")}</summary>
        <ul className="mt-2 space-y-2 text-sm">
          {state?.events?.map((e: any, i: number) => (
            <li key={i}>
              {new Date(e.at).toLocaleString(tr ? "tr-TR" : "fa-IR")} —{" "}
              {labels[e.kind] || txt("تغییر وضعیت", "Durum değişikliği")}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
