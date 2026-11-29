import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, Copy, CheckCircle2, Printer } from "lucide-react";
import type { PrintAdminData } from "@/lib/print.functions";
import { setupCode, printServerUrl } from "@/lib/print-rules";
type Connection = { mode: "local" | "cloud"; url: string };
export function PrintConnectionSetup({
  tr,
  connection,
  onConnection,
  save,
  prepare,
  pairing,
  data,
  busy,
  now,
  openPrinters,
}: {
  tr: boolean;
  connection: Connection;
  onConnection: (c: Connection) => void;
  save: () => Promise<boolean>;
  prepare: (name: string) => Promise<boolean>;
  pairing?: PrintAdminData["pairing"];
  data: PrintAdminData | null;
  busy: boolean;
  now: number;
  openPrinters: () => void;
}) {
  const t = (fa: string, tur: string) => (tr ? tur : fa);
  const [name, setName] = useState(""),
    [copied, setCopied] = useState(false),
    [os, setOs] = useState("windows");
  let origin = "";
  try {
    origin = printServerUrl(connection.url);
  } catch {}
  const loopback = origin && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname);
  const invalidCloud = connection.mode === "cloud" && loopback;
  const agent = data?.agents.find((a) => a.id === pairing?.agentId);
  const connected = !!agent?.last_seen;
  const expired = !!pairing && Date.parse(pairing.expiresAt) <= now;
  const code = pairing && origin ? setupCode(origin, pairing.code) : "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      const area = document.createElement("textarea");
      area.value = code;
      document.body.appendChild(area);
      area.select();
      setCopied(document.execCommand("copy"));
      area.remove();
    }
  }
  return (
    <div className="space-y-5">
      <div className="rounded-xl border bg-primary/5 p-4 text-sm leading-7">
        {t(
          "روی کامپیوتری که چاپگرها به آن متصل هستند این مراحل را انجام دهید. نصب فقط یک‌بار است؛ بعد از روشن‌شدن ویندوز، اتصال خودکار برقرار می‌شود.",
          "Bu adımları yazıcıların bağlı olduğu bilgisayarda yapın. Bir kez kurulur; Windows açıldığında otomatik bağlanır.",
        )}
      </div>
      <details className="admin-tile p-4" open={!!invalidCloud || !origin}>
        <summary className="cursor-pointer font-medium">
          {t("آدرس هتل و نوع نصب", "Otel adresi ve kurulum türü")}{" "}
          <span dir="ltr" className="text-xs text-muted-foreground">
            {connection.url}
          </span>
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label>
            {t("محل نصب برنامه", "Kurulum yeri")}
            <select
              className="mt-2 w-full rounded-lg border bg-background p-3"
              value={connection.mode}
              onChange={(e) =>
                onConnection({ ...connection, mode: e.target.value as Connection["mode"] })
              }
            >
              <option value="local">{t("داخل هتل", "Otel içinde")}</option>
              <option value="cloud">{t("سرور ابری / VPS", "Bulut / VPS")}</option>
            </select>
          </label>
          <label>
            {t("آدرس برنامه برای کامپیوتر چاپ", "Yazdırma bilgisayarının erişeceği adres")}
            <Input
              dir="ltr"
              value={connection.url}
              placeholder="https://hotel.example.com"
              onChange={(e) => onConnection({ ...connection, url: e.target.value })}
            />
          </label>
        </div>
        {loopback && (
          <p className="mt-3 text-sm text-amber-500">
            {t(
              "این آدرس فقط روی همین کامپیوتر کار می‌کند. برای کامپیوتر دیگر، دامنهٔ HTTPS هتل را وارد کنید.",
              "Bu adres yalnızca bu bilgisayarda çalışır. Başka bilgisayar için otelin HTTPS adresini girin.",
            )}
          </p>
        )}
        {invalidCloud && (
          <p className="mt-3 text-sm text-destructive">
            {t(
              "localhost آدرس سرور ابری نیست. برای نصب فعلی «داخل هتل» را انتخاب کنید یا دامنهٔ واقعی سرور را بنویسید.",
              "localhost bir bulut adresi değildir. Otel içi kurulumu seçin veya gerçek alan adını yazın.",
            )}
          </p>
        )}
        <Button
          className="mt-3"
          disabled={busy || !origin || !!invalidCloud}
          onClick={() => void save()}
        >
          {t("ذخیرهٔ آدرس", "Adresi kaydet")}
        </Button>
      </details>
      <section className="admin-tile space-y-4 p-5">
        <h3 className="font-semibold">
          {t("۱. رابط چاپ را دانلود و باز کنید", "1. Yazdırma aracını indirin ve açın")}
        </h3>
        <div className="flex gap-2">
          <Button
            variant={os === "windows" ? "default" : "outline"}
            onClick={() => setOs("windows")}
          >
            Windows
          </Button>
          <Button variant={os === "linux" ? "default" : "outline"} onClick={() => setOs("linux")}>
            Linux
          </Button>
        </div>
        {os === "windows" ? (
          <>
            <Button asChild>
              <a href="/print-agent/ELY-Print-Setup.exe" download>
                <Download size={18} />
                {t("دانلود نصب‌کنندهٔ ویندوز", "Windows kurucusunu indir")}
              </a>
            </Button>
            <p className="text-sm leading-7">
              {t(
                "فایل را باز کنید و درخواست دسترسی مدیر ویندوز را تأیید کنید. فایل‌های لازم همراه نصب‌کننده هستند؛ نیازی به نصب Python یا واردکردن دستور نیست.",
                "Dosyayı açın ve Windows yönetici iznini onaylayın. Gerekli dosyalar pakettedir; Python veya komut gerekmez.",
              )}
            </p>
          </>
        ) : (
          <p className="text-sm leading-7">
            {t(
              "نصب خودکار لینوکس Ubuntu/Debian با systemd از راهنمای پیشرفتهٔ پایین صفحه انجام می‌شود؛ این فایل اجرایی مخصوص ویندوز است.",
              "Ubuntu/Debian systemd kurulumu aşağıdaki gelişmiş kılavuzdadır; bu çalıştırılabilir dosya Windows içindir.",
            )}
          </p>
        )}
      </section>
      <section className="admin-tile space-y-4 p-5">
        <h3 className="font-semibold">
          {t("۲. کد را در نصب‌کننده جای‌گذاری کنید", "2. Kodu kurucuya yapıştırın")}
        </h3>
        <div className="flex flex-wrap gap-3">
          <Input
            className="max-w-sm"
            aria-label="Print computer name"
            placeholder={t("نام کامپیوتر؛ مثلاً پذیرش", "Bilgisayar adı; örn. resepsiyon")}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            disabled={busy || !name.trim() || !origin || !!invalidCloud}
            onClick={async () => {
              setCopied(false);
              await prepare(name);
            }}
          >
            {pairing
              ? t("ساخت کد جدید همین کامپیوتر", "Aynı bilgisayar için yeni kod")
              : t("ساخت کد راه‌اندازی", "Kurulum kodu oluştur")}
          </Button>
        </div>
        {pairing && (
          <div className="space-y-3 rounded-lg border p-4">
            {expired ? (
              <p className="text-amber-500">
                {t(
                  "اعتبار کد تمام شده؛ کد جدید بسازید. نیازی به دانلود دوباره نیست.",
                  "Kodun süresi doldu; yeni kod oluşturun. Yeniden indirmek gerekmez.",
                )}
              </p>
            ) : (
              <>
                <Button onClick={() => void copy()}>
                  <Copy size={16} />
                  {copied
                    ? t("کپی شد؛ در نصب‌کننده جای‌گذاری کنید", "Kopyalandı; kurucuya yapıştırın")
                    : t("کپی کد راه‌اندازی", "Kurulum kodunu kopyala")}
                </Button>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "آدرس سرور در کد قرار دارد. یک‌بارمصرف است و ۱۰ دقیقه اعتبار دارد.",
                    "Sunucu adresi kodun içindedir. Tek kullanımlıktır ve 10 dakika geçerlidir.",
                  )}
                </p>
                <details>
                  <summary className="text-xs cursor-pointer">
                    {t("نمایش کد برای کپی دستی", "Elle kopyalama için kodu göster")}
                  </summary>
                  <textarea
                    aria-label="Setup code"
                    readOnly
                    dir="ltr"
                    className="mt-2 w-full rounded border bg-background p-2 text-xs"
                    value={code}
                  />
                </details>
              </>
            )}
          </div>
        )}
      </section>
      <section className="admin-tile space-y-4 p-5">
        <h3 className="font-semibold">
          {t("۳. مشخص کنید هر چاپگر برای کدام بخش است", "3. Her yazıcının bölümünü seçin")}
        </h3>
        {connected ? (
          <p className="flex items-center gap-2 text-primary">
            <CheckCircle2 size={18} />
            {t("کامپیوتر متصل شد؛", "Bilgisayar bağlandı;")} {agent?.printers.length ?? 0}{" "}
            {t("چاپگر شناسایی شده", "yazıcı bulundu")}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t(
              "پس از نصب، نام کامپیوتر و چاپگرها خودکار در پنل ظاهر می‌شوند.",
              "Kurulumdan sonra bilgisayar ve yazıcı adları panelde otomatik görünür.",
            )}
          </p>
        )}
        <p className="text-sm leading-7">
          {t(
            "برای هر چاپگر، بخش‌ها (مثلاً رستوران یا کافه)، اندازهٔ کاغذ و تعداد نسخه را انتخاب کنید؛ سپس یک فیش آزمایشی بفرستید.",
            "Her yazıcı için bölüm, kağıt ve kopya sayısını seçin; ardından test fişi gönderin.",
          )}
        </p>
        <Button onClick={openPrinters}>
          <Printer size={18} />
          {t("انتخاب چاپگر و بخش", "Yazıcı ve bölüm seç")}
        </Button>
      </section>
      <details className="admin-tile p-4">
        <summary className="cursor-pointer font-medium">
          {t("اگر نصب یا شناسایی چاپگر انجام نشد", "Kurulum veya yazıcı bulma başarısızsa")}
        </summary>
        <ul className="mt-3 list-disc space-y-2 ps-5 text-sm leading-7">
          <li>
            {t(
              "در نصب‌کننده «بررسی وضعیت» و در صورت نیاز «تعمیر / به‌روزرسانی» را بزنید.",
              "Kurucuda Durum ve gerekirse Onar / güncelle düğmesini kullanın.",
            )}
          </li>
          <li>
            {t(
              "چاپگرهای USB و IP را روی همین کامپیوتر نصب کنید. برای چاپگر اشتراکی، در نصب‌کننده گزینهٔ حساب شبکه را روشن کنید؛ چاپگر باید برای همان حساب نصب و قابل‌دسترسی باشد. فهرست از خود رابطِ در حال اجرا دریافت می‌شود.",
              "USB ve IP yazıcılarını bu bilgisayara kurun. Paylaşılan yazıcılarda kurucunun ağ hesabı seçeneğini açın; yazıcı o hesap için kurulu ve erişilebilir olmalı. Liste çalışan bağlantıdan alınır.",
            )}
          </li>
          <li>
            {t(
              "قطع اینترنت به نصب دوباره نیاز ندارد؛ رابط خودکار دوباره متصل می‌شود.",
              "İnternet kesintisi yeniden kurulum gerektirmez; istemci yeniden bağlanır.",
            )}
          </li>
          <li>
            {t(
              "بعضی ویندوزها برای فایل بدون امضای ناشر هشدار نشان می‌دهند. محافظت ویندوز را خاموش نکنید؛ در سیستم سازمانی از مسئول IT کمک بگیرید.",
              "Bazı Windows sistemleri imzasız dosya uyarısı gösterir. Windows korumasını kapatmayın; kuruluş sisteminde BT desteği alın.",
            )}
          </li>
        </ul>
      </details>
    </div>
  );
}
