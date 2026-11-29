import { usePanelActivity } from "./PanelActivity";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Activity, CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { marketRules } from "@/lib/market";
import { apiDeployment, type DeploymentStatus } from "@/lib/deployment.functions";
import { domainSettingsSchema } from "@/lib/deployment-rules";
import { CommandBox } from "./PrintersTab";
export function DeploymentTab() {
  const panelActive = usePanelActivity();
  const { token, db } = useStore();
  const { lang } = useLang();
  const ui = (fa: string, tr: string) => (lang === "tr" ? tr : fa);
  const call = useServerFn(apiDeployment);
  const [status, setStatus] = useState<DeploymentStatus | null>(null),
    [domain, setDomain] = useState(""),
    [email, setEmail] = useState(""),
    [mode, setMode] = useState<"local" | "cloud">("local"),
    [terms, setTerms] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const initial = useRef(false),
    inFlight = useRef(false);
  const errorText = (code: string) =>
    ({
      public_dns_required: ui(
        "رکورد عمومی A یا AAAA معتبر پیدا نشد. DNS دامنه را بررسی کنید؛ DNS داخلی به‌تنهایی برای این روش کافی نیست.",
        "Geçerli genel A/AAAA kaydı yok. Genel DNS kaydını kontrol edin.",
      ),
      invalid_domain: ui(
        "نام دامنه معتبر نیست. فقط نام را بدون https وارد کنید.",
        "Yalnızca alan adını https olmadan girin.",
      ),
      operation_busy: ui("درخواست قبلی هنوز در حال انجام است.", "Önceki işlem sürüyor."),
      proxy_configuration_failed: ui(
        "تنظیم وب‌سرور اعمال نشد؛ لاگ Caddy را بررسی کنید.",
        "Web sunucusu ayarı uygulanamadı; Caddy günlüğünü kontrol edin.",
      ),
      domain_required: ui("ابتدا دامنه را ثبت کنید.", "Önce alan adı kaydedin."),
    })[code] ??
    ui(
      "عملیات انجام نشد. اتصال سرور و پیش‌نیازها را بررسی و دوباره تلاش کنید.",
      "İşlem başarısız. Sunucu bağlantısını ve ön koşulları kontrol edin.",
    );
  const run = async (action: "status" | "domain" | "renew" | "diagnose", background = false) => {
    if (!token || (background && inFlight.current)) return;
    if (!background) {
      setBusy(true);
      setError("");
      setMessage("");
    }
    while (inFlight.current) await new Promise((r) => setTimeout(r, 50));
    inFlight.current = true;
    try {
      const result = await call({
        data: {
          token,
          action,
          ...(action === "domain"
            ? {
                settings: domainSettingsSchema.parse({
                  domain,
                  email,
                  terms,
                  mode,
                  domainOnly: true,
                }),
              }
            : {}),
          ...(action === "diagnose" ? { domain: domain.trim().toLowerCase() } : {}),
        },
      });
      setStatus(result);
      if (!initial.current) {
        setDomain(result.domain);
        setEmail(result.email);
        setMode(result.mode ?? "local");
        initial.current = true;
      }
      if (action === "domain" || action === "renew")
        setMessage(
          result.certificate
            ? ui(
                "گواهی معتبر است و تمدید خودکار فعال است.",
                "Sertifika geçerli; otomatik yenileme etkin.",
              )
            : ui(
                "درخواست ثبت شد؛ نتیجهٔ صدور هنوز تأیید نشده است. وضعیت به‌صورت خودکار به‌روز می‌شود.",
                "İstek kaydedildi; sertifika henüz doğrulanmadı. Durum otomatik güncellenir.",
              ),
        );
    } catch (e) {
      setStatus((s) => (s ? { ...s, certificate: null } : s));
      setError(errorText(e instanceof Error ? e.message : ""));
    } finally {
      inFlight.current = false;
      if (!background) setBusy(false);
    }
  };
  const ref = useRef(run);
  ref.current = run;
  useEffect(() => {
    void ref.current("status");
    const id = setInterval(() => {
      if (panelActive.current && document.visibilityState === "visible") void ref.current("status", true);
    }, 5000);
    return () => clearInterval(id);
  }, [token]);
  const time = (s: string) =>
    new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "fa-IR", {
      timeZone: marketRules(db.market).timeZone,
      calendar: db.market?.calendar ?? "persian",
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date(s));
  const eventName = (kind: string) =>
    ({
      https_requested: ui("درخواست HTTPS", "HTTPS istendi"),
      configuration_applied: ui("تنظیمات اعمال شد", "Ayar uygulandı"),
      certificate_valid: ui("گواهی معتبر مشاهده شد", "Geçerli sertifika algılandı"),
      renewal_check_requested: ui("بررسی / تلاش مجدد تمدید", "Yenileme kontrolü istendi"),
      diagnostics_checked: ui("آزمون DNS و مسیر", "DNS / yol testi"),
      operation_failed: ui("عملیات ناموفق", "İşlem başarısız"),
      restore_failed: ui("بازیابی تنظیمات ناموفق", "Ayar geri yüklemesi başarısız"),
    })[kind] ?? kind;
  return (
    <div dir={lang === "tr" ? "ltr" : "rtl"} className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="admin-section-title">
          <ShieldCheck />
          {ui("دامنه و HTTPS رایگان", "Alan adı ve ücretsiz HTTPS")}
        </h2>
        <Button
          variant="outline"
          size="icon"
          aria-label="Refresh HTTPS"
          disabled={busy}
          onClick={() => void run("status")}
        >
          <RefreshCw size={16} />
        </Button>
      </div>
      <div
        className={`rounded-xl border p-4 ${status?.certificate ? "border-primary bg-primary/10" : "border-border"}`}
      >
        <h3 className="font-semibold">
          {status?.certificate
            ? ui("HTTPS معتبر · تمدید خودکار", "Geçerli HTTPS · otomatik yenileme")
            : status?.domain
              ? ui("در انتظار گواهی معتبر", "Geçerli sertifika bekleniyor")
              : ui("دامنهٔ این هتل را وارد کنید", "Bu otelin alan adını girin")}
        </h3>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          {ui(
            "گواهی Let’s Encrypt رایگان است. دامنه و اینترنت را مجموعه تأمین می‌کند. دریافت و تمدید خودکار به درست‌بودن DNS و دسترسی به سرور وابسته است.",
            "Let’s Encrypt sertifikası ücretsizdir. Alan adı ve internet otele aittir. Otomatik alım ve yenileme DNS ve sunucu erişimine bağlıdır.",
          )}
        </p>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-primary">
          {message}
        </p>
      )}
      {status && !status.available && (
        <p className="rounded-lg bg-muted p-4 text-sm">
          {ui(
            "سرویس مدیریت HTTPS در این نصب متصل نیست؛ راهنمای سرور پایین صفحه را ببینید.",
            "HTTPS yönetim servisi bu kurulumda bağlı değil; aşağıdaki sunucu kılavuzuna bakın.",
          )}
        </p>
      )}
      <form
        className="admin-tile space-y-4 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run("domain");
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            {ui("محل نصب", "Kurulum yeri")}
            <select
              className="mt-2 w-full rounded-lg border bg-background p-3"
              value={mode}
              onChange={(e) => setMode(e.target.value as "local" | "cloud")}
            >
              <option value="local">{ui("سرور داخل هتل", "Otel içindeki sunucu")}</option>
              <option value="cloud">{ui("VPS / سرویس ابری", "VPS / bulut")}</option>
            </select>
          </label>
          <label className="text-sm">
            {ui("دامنهٔ اختصاصی هتل", "Otel alan adı")}
            <Input
              required
              dir="ltr"
              className="mt-2"
              placeholder="hotel.example.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value.trim().toLowerCase())}
            />
          </label>
          <label className="text-sm sm:col-span-2">
            {ui("ایمیل مسئول گواهی", "Sertifika sorumlusu e-postası")}
            <Input
              required
              type="email"
              dir="ltr"
              className="mt-2"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          {ui(
            "مدیریت این دامنه در اختیار مجموعه است و شرایط Let’s Encrypt پذیرفته است.",
            "Alan adı otelin kontrolünde ve Let’s Encrypt koşulları kabul ediliyor.",
          )}
        </label>
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={busy || !domain || !status?.available}
            onClick={() => void run("diagnose")}
          >
            <Activity size={16} />
            {ui("آزمون DNS و مسیر", "DNS ve bağlantıyı test et")}
          </Button>
          <Button type="submit" disabled={busy || !terms || !status?.available}>
            <ShieldCheck size={16} />
            {busy
              ? ui("در حال بررسی…", "Kontrol ediliyor…")
              : ui("ذخیره و دریافت HTTPS", "Kaydet ve HTTPS al")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy || !status?.domain || !status?.available}
            onClick={() => void run("renew")}
          >
            {ui("بررسی و تمدید / تلاش مجدد", "Yenilemeyi kontrol et / tekrar dene")}
          </Button>
        </div>
        <p className="text-xs leading-6 text-muted-foreground">
          {ui(
            "تمدید در زمان لازم خودکار است. دکمهٔ تمدید تنظیمات را دوباره فعال و گواهی را بررسی می‌کند؛ گواهی معتبر را حذف نمی‌کند و صدور مجدد زودهنگام را تحمیل نمی‌کند.",
            "Yenileme gerektiğinde otomatiktir. Düğme yapılandırmayı yeniden uygular ve sertifikayı kontrol eder; geçerli sertifikayı silmez veya erken yeniden düzenlemeyi zorlamaz.",
          )}
        </p>
      </form>
      <section className="admin-tile space-y-3 p-4">
        <h3 className="font-semibold">{ui("پیش‌نیازهای همین نصب", "Bu kurulumun ön koşulları")}</h3>
        <ol className="list-decimal space-y-2 ps-5 text-sm leading-7">
          <li>
            {ui(
              "رکورد A دامنه به IP عمومی مقصد اشاره کند. رکورد AAAA فقط در صورت IPv6 صحیح باقی بماند.",
              "A kaydı genel hedef IP’ye yönlenmeli. AAAA yalnızca çalışan IPv6 varsa kalmalı.",
            )}
          </li>
          <li>
            {mode === "local"
              ? ui(
                  "در مودم/روتر، TCP پورت‌های ۸۰ و ۴۴۳ را به سرور هتل فوروارد کنید؛ سپس فایروال سرور و مسیر Windows/WSL را بررسی کنید. پشت CGNAT، فوروارد روتر به‌تنهایی کافی نیست.",
                  "Modem/yönlendiricide TCP 80 ve 443’ü otel sunucusuna iletin; güvenlik duvarı ve Windows/WSL yolunu kontrol edin. CGNAT arkasında port iletimi yeterli değildir.",
                )
              : ui(
                  "در فایروال VPS و Security Group شرکت میزبان، TCP پورت‌های ۸۰ و ۴۴۳ باز باشند.",
                  "VPS güvenlik duvarında ve sağlayıcının Security Group ayarında TCP 80 ve 443 açık olmalı.",
                )}
          </li>
          <li>
            {ui(
              "همین مسیر باید هنگام تمدید هم در دسترس باشد. اگر بعد از صدور پورت‌ها را می‌بندید، باید پیش از تمدید دوباره باز شوند یا روش DNS-01 جداگانه راه‌اندازی شود.",
              "Yenileme sırasında da bu yol erişilebilir olmalı. Portları kapatırsanız yenilemeden önce açın veya ayrıca DNS-01 kurun.",
            )}
          </li>
          {mode === "local" && (
            <li>
              {ui(
                "در DNS داخلی، همان دامنه را به IP خصوصی سرور برگردانید تا مهمان داخل شبکه مستقیماً به هتل وصل شود. گواهی عمومی برای همان نام معتبر خواهد بود.",
                "İç DNS’te aynı alan adını sunucunun özel IP’sine yönlendirin. Genel sertifika aynı ad için geçerlidir.",
              )}
            </li>
          )}
        </ol>
      </section>
      {status?.diagnostics && (
        <section className="admin-tile space-y-3 p-4">
          <h3 className="font-semibold">
            {ui("نتیجهٔ آزمون", "Test sonucu")} · <span dir="ltr">{status.diagnostics.domain}</span>
          </h3>
          <p className={status.diagnostics.publicDNS ? "text-primary" : "text-destructive"}>
            {status.diagnostics.publicDNS
              ? ui("رکورد عمومی پیدا شد", "Genel DNS bulundu")
              : ui("رکورد عمومی قابل استفاده پیدا نشد", "Kullanılabilir genel DNS bulunamadı")}
          </p>
          <p className="text-sm" dir="ltr">
            {status.diagnostics.addresses.join(" · ") || "—"}
          </p>
          {status.diagnostics.ports.map((p) => (
            <p className="text-sm" dir="ltr" key={p.address}>
              {p.address} · TCP 80: {p.http ? "✓" : "—"} · TCP 443: {p.https ? "✓" : "—"}
            </p>
          ))}
          <p className="text-xs leading-6 text-muted-foreground">
            {ui(
              "این آزمون از سمت سرور انجام می‌شود و تأیید دسترسی از کل اینترنت نیست. NAT loopback ممکن است نتیجه را تغییر دهد؛ آزمون نهایی با اینترنت موبایل و اعتبارسنجی Let’s Encrypt است.",
              "Bu test sunucudan yapılır; tüm internetten erişimi kanıtlamaz. NAT loopback sonucu etkileyebilir. Son doğrulama mobil internet ve Let’s Encrypt ile yapılır.",
            )}
          </p>
        </section>
      )}
      {status?.certificate && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ui("انقضا: ", "Bitiş: ") + time(status.certificate.expiresAt),
            ui("روز باقی‌مانده: ", "Kalan gün: ") + status.certificate.daysLeft,
            status.certificate.issuer,
          ].map((t) => (
            <div className="admin-tile p-4 text-sm" key={t}>
              <CheckCircle2 className="mb-2 h-5 w-5 text-primary" />
              {t}
            </div>
          ))}
        </div>
      )}
      <details className="admin-tile p-4">
        <summary className="cursor-pointer font-semibold">
          {ui("راهنمای سرور و فرمان‌های عیب‌یابی", "Sunucu kılavuzu ve tanılama komutları")}
        </summary>
        <div className="space-y-4 pt-4">
          <p className="text-sm leading-7">
            {ui(
              "فرمان‌ها را در پوشهٔ deploy برنامه، روی سرور اجرا کنید. مسیر فایل تنظیمات در نصب استاندارد زیر است؛ اگر نصاب مسیر دیگری تعیین کرده، همان مسیر را جایگزین کنید.",
              "Komutları sunucuda uygulamanın deploy klasöründe çalıştırın. Standart ayar dosyası aşağıdadır; farklı kurulum yolu varsa değiştirin.",
            )}
          </p>
          <CommandBox
            text={
              'export HOTEL_ENV_FILE=/etc/hotel-concierge/runtime.env\ndocker compose --env-file "$HOTEL_ENV_FILE" ps\ndocker compose --env-file "$HOTEL_ENV_FILE" up -d gateway control\ndocker compose --env-file "$HOTEL_ENV_FILE" logs --tail=100 gateway control\nsudo ss -ltnp | grep -E ":(80|443) "'
            }
          />
          <p className="text-sm leading-7">
            {ui(
              "اگر خود سرور داخل WSL ویندوز است: فایل زیر را از همین سرور دریافت و در PowerShell مدیر اجرا کنید. پورت‌های TCP ۸۰ و ۴۴۳ ویندوز را به WSL متصل می‌کند؛ با تغییر IP داخلی WSL دوباره اجرا شود. پورت روتر باید به IP ویندوز هدایت شود.",
              "Sunucu Windows WSL içindeyse aşağıdaki betiği indirip yönetici PowerShell’de çalıştırın. TCP 80/443 WSL’ye yönlenir; WSL IP’si değişince tekrar çalıştırın.",
            )}
          </p>
          <a
            className="text-primary underline text-sm"
            href="/print-agent/connect-wsl-https.ps1"
            download
          >
            connect-wsl-https.ps1
          </a>
          <CommandBox
            text={
              "powershell -NoProfile -ExecutionPolicy Bypass -File .\\connect-wsl-https.ps1 -Distribution Ubuntu-24.04"
            }
          />
          <p className="text-sm">
            {ui(
              "فقط اگر فایروال UFW فعال است، روی سرور Ubuntu:",
              "Ubuntu sunucusunda yalnızca UFW etkinse:",
            )}
          </p>
          <CommandBox text={"sudo ufw status\nsudo ufw allow 80/tcp\nsudo ufw allow 443/tcp"} />
          <p className="text-sm">
            {ui(
              "بررسی از بیرون شبکه (نام دامنهٔ خود را جایگزین کنید):",
              "Ağ dışından kontrol (kendi alan adınızı kullanın):",
            )}
          </p>
          <CommandBox
            text={`nslookup ${/^[a-z0-9.-]+$/.test(domain) ? domain : "hotel.example.com"}\ncurl -I https://${/^[a-z0-9.-]+$/.test(domain) ? domain : "hotel.example.com"}`}
          />
          <p className="text-xs leading-6 text-muted-foreground">
            {ui(
              "برای این کار پورت دیتابیس یا چاپگر را روی اینترنت باز نکنید. صدور HTTPS نیاز به خرید گواهی ندارد. فرمان‌های اصلی دریافت و تمدید از دکمه‌های همین صفحه اجرا می‌شوند.",
              "Veritabanı veya yazıcı portlarını internete açmayın. HTTPS sertifikası satın almak gerekmez. Alma ve yenileme işlemlerini bu sayfadaki düğmeler yürütür.",
            )}
          </p>
        </div>
      </details>
      <section className="space-y-3">
        <h3 className="font-semibold">{ui("رویدادهای HTTPS", "HTTPS olayları")}</h3>
        {!status?.events?.length && (
          <p className="text-sm text-muted-foreground">
            {ui("هنوز رویدادی ثبت نشده است.", "Henüz olay yok.")}
          </p>
        )}
        <div className="max-h-64 overflow-auto">
          {status?.events?.map((e, i) => (
            <div className="flex flex-wrap justify-between gap-3 border-b py-3 text-xs" key={i}>
              <span>{time(e.at)}</span>
              <span>{eventName(e.kind)}</span>
              <span dir="ltr">{e.detail}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
