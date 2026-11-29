import { usePanelActivity } from "./PanelActivity";
import {moduleEnabled} from "@/lib/business";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  Check,
  Copy,
  Download,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { marketRules } from "@/lib/market";
import { apiPrintAdmin, type PrintAdminData } from "@/lib/print.functions";
import { connectionOnline, printServerUrl, powershellQuote, shellQuote } from "@/lib/print-rules";
import { z } from "zod";
import { printerSchema } from "@/lib/print-rules";
import { PrintConnectionSetup } from "./PrintConnectionSetup";
type Draft = z.infer<typeof printerSchema>;
export function CommandBox({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <pre
        dir="ltr"
        className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-background p-4 pe-12 text-left text-xs leading-6"
      >
        {text}
      </pre>
      <Button
        size="icon"
        variant="ghost"
        className="absolute end-1 top-1"
        aria-label="Copy command"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
      </Button>
    </div>
  );
}
export function PrintersTab(){const {db}=useStore();const {lang}=useLang();return moduleEnabled(db.business,'printing')?<EnabledPrintersTab/>:<p className="rounded-xl border border-border p-4 text-sm">{lang==='tr'?'Yazdırma modülü kapalı. Süper yönetici tarafından etkinleştirilebilir.':'ماژول چاپ غیرفعال است؛ از تنظیمات ماژول‌های سوپرادمین فعال می‌شود.'}</p>;}
function EnabledPrintersTab() {
  const panelActive = usePanelActivity();
  const { token, db } = useStore();
  const { lang, tl } = useLang();
  const ui = (fa: string, tr: string) => (lang === "tr" ? tr : fa);
  const call = useServerFn(apiPrintAdmin);
  const [data, setData] = useState<PrintAdminData | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [lost, setLost] = useState(false),
    [tab, setTab] = useState(0),
    [now, setNow] = useState(Date.now()),
    [received, setReceived] = useState(Date.now());
  const [draft, setDraft] = useState<Draft | null>(null),
    [agentName, setAgentName] = useState(""),
    [pairing, setPairing] = useState<PrintAdminData["pairing"]>(),
    [os, setOS] = useState<"windows" | "linux">("windows");
  const [connection, setConnection] = useState({ mode: "local" as "local" | "cloud", url: "" }),
    [connectionDirty, setConnectionDirty] = useState(false);
  const inFlight = useRef(false);
  const initial = useRef(false);
  useEffect(() => {
    if (draft)
      document
        .getElementById("printer-setup-form")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [draft?.agentId, draft?.systemName]);
  const run = async (
    action:
      | "load"
      | "probe"
      | "reprint"
      | "test"
      | "createAgent"
      | "revokeAgent"
      | "savePrinter"
      | "deletePrinter"
      | "setAuto"
      | "connection",
    extra: Record<string, unknown> = {},
    background = false,
  ) => {
    if (!token || (background && inFlight.current)) return false;
    if (!background) {
      setBusy(true);
      setError("");
    }
    while (inFlight.current) await new Promise((r) => setTimeout(r, 50));
    inFlight.current = true;
    try {
      const r = await call({ data: { token, action, ...extra } });
      setData(r);
      setReceived(Date.now());
      setLost(false);
      if (!initial.current) {
        setConnection({ mode: r.connection.mode, url: r.connection.url || window.location.origin });
        initial.current = true;
      }
      if (r.pairing) setPairing(r.pairing);
      return true;
    } catch {
      setLost(true);
      if (!background)
        setError(
          ui(
            "عملیات انجام نشد. اتصال، نام چاپگر و وضعیت کلاینت را بررسی کنید؛ اطلاعات فرم حفظ شده است.",
            "İşlem başarısız. Bağlantıyı ve yazıcıyı kontrol edin; form korunmuştur.",
          ),
        );
      return false;
    } finally {
      inFlight.current = false;
      if (!background) setBusy(false);
    }
  };
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    void runRef.current("load");
    const poll = setInterval(() => {
      if (panelActive.current && document.visibilityState === "visible") void runRef.current("load", {}, true);
    }, 3000);
    const tick = setInterval(() => { if (panelActive.current && document.visibilityState === "visible") setNow(Date.now()); }, 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [token]);
  const time = (s: string | null) =>
    s
      ? new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "fa-IR", {
          timeZone: marketRules(db.market).timeZone,
          calendar: db.market?.calendar ?? "persian",
          dateStyle: "short",
          timeStyle: "medium",
        }).format(new Date(s))
      : "—";
  const status = (s: string) =>
    ({
      pending: ui("در صف", "Kuyrukta"),
      sent: ui("در حال تحویل", "Gönderiliyor"),
      submitted: ui("تحویل سیستم چاپ", "Yazdırma sistemine iletildi"),
      printed: ui("موفق در نسخهٔ قدیمی", "Eski sürümde başarılı"),
      failed: ui("انجام نشد", "Başarısız"),
      uncertain: ui("نتیجه نامشخص؛ بررسی لازم", "Sonuç belirsiz; kontrol edin"),
      cancelled: ui("لغو شده", "İptal edildi"),
    })[s] ?? s;
  const events = (s: string) =>
    ({
      connected: ui("اتصال برقرار شد", "Bağlandı"),
      disconnected: ui("قطع ارتباط تشخیص داده شد", "Bağlantı kesintisi algılandı"),
      paired: ui("کلاینت متصل شد", "İstemci eşleştirildi"),
      revoked: ui("دسترسی باطل شد", "Erişim iptal edildi"),
      probe_ok: ui("آزمون رفت‌وبرگشت موفق", "Gidiş-dönüş testi başarılı"),
    })[s] ?? s;
  let origin = "";
  try {
    origin = printServerUrl(connection.url);
  } catch {}
  const cmd = origin
    ? os === "windows"
      ? `$server = ${powershellQuote(origin)}\nInvoke-WebRequest -UseBasicParsing "$server/print-agent/install.ps1" -OutFile "$env:TEMP\\ely-print-install.ps1"\npowershell -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\\ely-print-install.ps1" -Server $server`
      : `curl --fail --show-error ${shellQuote(origin + "/print-agent/install-linux.sh")} -o /tmp/ely-print-install.sh\nsudo bash /tmp/ely-print-install.sh ${shellQuote(origin)}`
    : "";
  const downloadLogs = () => {
    const rows = [
      ["time", "computer", "event", "observed"],
      ...(data?.events ?? []).map((e) => [
        e.occurred_at,
        data?.agents.find((a) => a.id === e.agent_id)?.name ?? e.agent_id,
        events(e.kind),
        e.observed_at,
      ]),
    ];
    const csv =
      "\uFEFF" +
      rows
        .map((r) =>
          r
            .map(
              (x) =>
                '"' +
                String(x)
                  .replace(/^[=+@-]/, "'$&")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "ELY-print-connections.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div dir={lang === "tr" ? "ltr" : "rtl"} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="admin-section-title">
          <Printer />
          {ui("اتصال و مدیریت چاپ", "Yazıcı bağlantıları")}
        </h2>
        <div className="flex items-center gap-2 text-xs">
          <span className={lost ? "text-destructive" : "text-primary"}>
            ●{" "}
            {lost
              ? ui("ارتباط پنل با سرور قطع است", "Panel sunucuya erişemiyor")
              : data
                ? ui("وضعیت زنده · هر ۳ ثانیه", "Canlı durum · 3 saniye")
                : ui("در حال دریافت…", "Yükleniyor…")}
          </span>
          <Button
            variant="outline"
            size="icon"
            disabled={busy}
            aria-label="Refresh printers"
            onClick={() => void run("load")}
          >
            <RefreshCw size={16} />
          </Button>
        </div>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {[
          ui("کامپیوترها و چاپگرها", "Bilgisayarlar ve yazıcılar"),
          ui("راه‌اندازی اتصال", "Bağlantı kurulumu"),
          ui("سوابق اتصال و چاپ", "Bağlantı ve yazdırma kayıtları"),
        ].map((t, i) => (
          <Button key={i} variant={tab === i ? "default" : "outline"} onClick={() => setTab(i)}>
            {t}
          </Button>
        ))}
      </div>
      {tab === 1 && (
        <div className="space-y-5">
          <PrintConnectionSetup
            tr={lang === "tr"}
            connection={connection}
            onConnection={(c) => {
              setConnection(c);
              setConnectionDirty(true);
              setPairing(undefined);
            }}
            save={async () => {
              const ok = await run("connection", { connection });
              if (ok) setConnectionDirty(false);
              return ok;
            }}
            prepare={async (name) => {
              if (!(await run("connection", { connection }))) return false;
              setConnectionDirty(false);
              return run("createAgent", { name, ...(pairing ? { id: pairing.agentId } : {}) });
            }}
            pairing={pairing}
            data={data}
            busy={busy}
            now={now}
            openPrinters={() => setTab(0)}
          />
          <details className="admin-tile p-4">
            <summary className="cursor-pointer text-sm">
              {ui("راهنمای پیشرفته و نصب لینوکس", "Gelişmiş kılavuz ve Linux kurulumu")}
            </summary>
            <div className="mt-4 space-y-5">
              <section className="admin-tile space-y-4 p-4">
                <h3 className="font-semibold">{ui("۱. آدرس سرور هتل", "1. Otel sunucusu")}</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm">
                    {ui("محل نصب برنامه", "Kurulum türü")}
                    <select
                      className="mt-2 w-full rounded-lg border bg-background p-3"
                      value={connection.mode}
                      onChange={(e) => {
                        setConnection({ ...connection, mode: e.target.value as "local" | "cloud" });
                        setConnectionDirty(true);
                      }}
                    >
                      <option value="local">{ui("داخل شبکهٔ هتل", "Otel ağı")}</option>
                      <option value="cloud">{ui("VPS یا فضای ابری", "VPS / bulut")}</option>
                    </select>
                  </label>
                  <label className="text-sm">
                    {ui("آدرس قابل دسترسی از کلاینت چاپ", "Yazdırma istemcisinin eriştiği adres")}
                    <Input
                      className="mt-2"
                      dir="ltr"
                      placeholder="https://hotel.example.com"
                      value={connection.url}
                      onChange={(e) => {
                        setConnection({ ...connection, url: e.target.value });
                        setConnectionDirty(true);
                      }}
                    />
                  </label>
                </div>
                <p className="text-xs leading-6 text-muted-foreground">
                  {ui(
                    "در هر دو حالت، کلاینت اتصال خروجی برقرار می‌کند؛ بازکردن پورت ورودی روی کامپیوتر چاپ لازم نیست. localhost فقط برای کلاینت روی همان دستگاه است.",
                    "Her iki modda istemci dışarıya bağlanır; yazdırma bilgisayarında gelen port açılmaz. localhost yalnızca aynı bilgisayar içindir.",
                  )}
                </p>
                <Button
                  disabled={busy || !origin || !connectionDirty}
                  onClick={async () => {
                    if (await run("connection", { connection })) {
                      setConnectionDirty(false);
                    }
                  }}
                >
                  {ui("ذخیرهٔ آدرس", "Adresi kaydet")}
                </Button>
              </section>
              <section className="admin-tile space-y-4 p-4">
                <h3 className="font-semibold">
                  {ui("۲. کد یک‌بارمصرف اتصال", "2. Tek kullanımlık eşleştirme kodu")}
                </h3>
                <div className="flex flex-wrap gap-3">
                  <Input
                    className="max-w-sm"
                    aria-label="Print computer name"
                    value={agentName}
                    placeholder={ui("مثلاً کامپیوتر پذیرش", "Örn. resepsiyon bilgisayarı")}
                    onChange={(e) => setAgentName(e.target.value)}
                  />
                  <Button
                    disabled={busy || !agentName.trim()}
                    onClick={() => void run("createAgent", { name: agentName })}
                  >
                    <Plus size={16} />
                    {ui("ساخت کد اتصال", "Kod oluştur")}
                  </Button>
                </div>
                {pairing && (
                  <div className="rounded-xl border border-primary p-4">
                    <p className="mb-2 text-sm">
                      {ui("فقط یک بار قابل استفاده؛ اعتبار تا", "Tek kullanımlık; son kullanım")}{" "}
                      {time(pairing.expiresAt)}
                    </p>
                    <CommandBox text={pairing.code} />
                  </div>
                )}
              </section>
              <section className="admin-tile space-y-4 p-4">
                <h3 className="font-semibold">
                  {ui("۳. نصب روی کامپیوتر چاپ", "3. Yazdırma bilgisayarına kurulum")}
                </h3>
                <div className="flex gap-2">
                  <Button
                    variant={os === "windows" ? "default" : "outline"}
                    onClick={() => setOS("windows")}
                  >
                    Windows
                  </Button>
                  <Button
                    variant={os === "linux" ? "default" : "outline"}
                    onClick={() => setOS("linux")}
                  >
                    Linux
                  </Button>
                </div>
                <p className="text-sm leading-7">
                  {os === "windows"
                    ? ui(
                        "این روش خط فرمان برای نصب اولیه با حساب SYSTEM و چاپگرهای نصب‌شده برای کل کامپیوتر است. برای حساب شبکه و چاپگر اشتراکی، از نصب‌کنندهٔ ویندوز بالای صفحه استفاده کنید. PowerShell را با Run as administrator باز کنید؛ دستور را اجرا و کد اتصال را وارد کنید.",
                        "Bu komut yöntemi SYSTEM hesabıyla, makine genelindeki yazıcıların ilk kurulumu içindir. Ağ hesabı ve paylaşılan yazıcılar için yukarıdaki Windows kurucusunu kullanın. PowerShell’i yönetici olarak açıp komutu çalıştırın ve bağlantı kodunu girin.",
                      )
                    : ui(
                        "نصب خودکار برای Ubuntu / Debian دارای systemd است. چاپگرها را در CUPS تعریف کنید. نصب‌کننده وابستگی‌ها، فونت و سرویس شروع خودکار را آماده می‌کند.",
                        "Otomatik kurulum systemd kullanan Ubuntu / Debian içindir. Yazıcıları CUPS’ta tanımlayın. Kurucu bağımlılıkları, yazı tiplerini ve servisi kurar.",
                      )}
                </p>
                {cmd ? (
                  <CommandBox text={cmd} />
                ) : (
                  <p className="text-destructive text-sm">
                    {ui(
                      "ابتدا آدرس HTTPS معتبر سرور را وارد کنید.",
                      "Önce geçerli HTTPS adresi girin.",
                    )}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {ui(
                    "کلید دائمی داخل فرمان قرار نمی‌گیرد. کد اتصال پس از مصرف یا ۱۰ دقیقه باطل می‌شود.",
                    "Kalıcı anahtar komutta yer almaz. Kod kullanımdan sonra veya 10 dakikada geçersiz olur.",
                  )}
                </p>
                <details>
                  <summary className="cursor-pointer font-medium">
                    {ui(
                      "راهنمای وضعیت، لاگ، به‌روزرسانی و حذف",
                      "Durum, günlük, güncelleme ve kaldırma",
                    )}
                  </summary>
                  <div className="space-y-3 pt-4">
                    <p className="text-sm">
                      {ui(
                        "بررسی وضعیت و مشاهدهٔ لاگ؛ ساعت فایل لاگ UTC است.",
                        "Durum ve günlük kontrolü; dosya saatleri UTC’dir.",
                      )}
                    </p>
                    <CommandBox
                      text={
                        os === "windows"
                          ? `Get-ScheduledTask -TaskName 'ELY Print Connector'\n$elyLog = Join-Path $env:ProgramData 'ELYPrint\\state\\agent.log'\nif (-not (Test-Path -LiteralPath $elyLog)) { $elyLog = Join-Path $env:ProgramData 'ELYPrint\\agent.log' }\nGet-Content -LiteralPath $elyLog -Tail 50 -Wait`
                          : `systemctl status ely-print --no-pager\nsudo tail -f /var/lib/ely-print/agent.log\nlpstat -p -d`
                      }
                    />
                    <p className="text-sm">
                      {os === "windows" ? ui(
                        "برای به‌روزرسانی ویندوز، نصب‌کنندهٔ جدید را دانلود و «تعمیر / به‌روزرسانی» را بزنید؛ کد جدید لازم نیست و حساب شبکه حفظ می‌شود. برای توقف یا حذف اجرای خودکار، داده و لاگ حفظ می‌شود:",
                        "Windows güncellemesi için yeni kurucuyu indirip Onar / güncelle düğmesini kullanın; yeni kod gerekmez ve ağ hesabı korunur. Durdurma/kaldırma verileri korur:",
                      ) : ui(
                        "برای به‌روزرسانی، کد جدید همان کامپیوتر را بسازید و دستور نصب را دوباره اجرا کنید. برای توقف یا حذف سرویس، داده و لاگ حفظ می‌شود:",
                        "Güncellemek için aynı bilgisayar için yeni kod oluşturup kurucuyu tekrar çalıştırın. Durdurma/kaldırma verileri korur:",
                      )}
                    </p>
                    <CommandBox
                      text={
                        os === "windows"
                          ? `Stop-ScheduledTask -TaskName 'ELY Print Connector'\nUnregister-ScheduledTask -TaskName 'ELY Print Connector' -Confirm:$false`
                          : `sudo systemctl disable --now ely-print\nsudo rm /etc/systemd/system/ely-print.service\nsudo systemctl daemon-reload`
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      {ui(
                        "اگر عامل قدیمی با Startup ویندوز نصب شده، قبل از جایگزینی آن را متوقف کنید. در لینوکس‌های دیگر، Python 3، CUPS client، WeasyPrint و فونت‌های همراه لازم‌اند.",
                        "Eski Windows başlangıç aracını değiştirmeden önce durdurun. Diğer Linux dağıtımları Python 3, CUPS client, WeasyPrint ve paket yazı tiplerini gerektirir.",
                      )}
                    </p>
                  </div>
                </details>
              </section>
            </div>
          </details>
        </div>
      )}
      {tab === 0 && (
        <div className="space-y-5">
          <div className="admin-tile flex items-center justify-between gap-3 p-4">
            <div>
              <h3 className="font-semibold">
                {ui("چاپ خودکار سفارش جدید", "Yeni siparişleri otomatik yazdır")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {ui(
                  "خاموش‌کردن، فقط صف‌سازی سفارش‌های بعدی را متوقف می‌کند.",
                  "Kapatmak yalnızca yeni siparişlerin kuyruğa alınmasını durdurur.",
                )}
              </p>
            </div>
            <input
              type="checkbox"
              aria-label={ui("چاپ خودکار", "Otomatik yazdırma")}
              checked={data?.autoPrint ?? false}
              disabled={busy || !data}
              onChange={(e) => void run("setAuto", { enabled: e.target.checked })}
            />
          </div>
          {!data?.agents.some((a) => !a.revoked) && (
            <div className="rounded-xl border border-dashed p-6 text-center">
              <p>
                {ui("هنوز کامپیوتر چاپی متصل نشده است.", "Henüz bağlı yazdırma bilgisayarı yok.")}
              </p>
              <Button className="mt-4" onClick={() => setTab(1)}>
                {ui("شروع راه‌اندازی", "Kuruluma başla")}
              </Button>
            </div>
          )}
          <div className="grid gap-4 xl:grid-cols-2">
            {data?.agents
              .filter((a) => !a.revoked)
              .map((a) => {
                const online =
                  !lost && connectionOnline(a.last_seen, data.serverTime, now - received);
                return (
                  <section key={a.id} className="admin-tile space-y-4 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">{a.name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {a.platform} · {a.version || ui("در انتظار نصب", "Kurulum bekleniyor")}
                        </p>
                      </div>
                      <span className={online ? "text-primary" : "text-destructive"}>
                        ●{" "}
                        {online
                          ? ui("متصل", "Bağlı")
                          : ui("قطع / منتظر اتصال", "Çevrimdışı / bekleniyor")}
                      </span>
                    </div>
                    <div className="text-xs leading-7">
                      <p>
                        {ui("آخرین پیام سلامت:", "Son sinyal:")} {time(a.last_seen)}
                      </p>
                      <p>
                        {ui("رفت‌وبرگشت آخرین درخواست:", "Son istek gidiş-dönüş:")}{" "}
                        {a.latency_ms ?? "—"} ms
                      </p>
                      <p>
                        {ui("آزمون ارتباط:", "Bağlantı testi:")}{" "}
                        {a.probe_ack_at
                          ? time(a.probe_ack_at)
                          : a.probe_requested_at
                            ? ui("منتظر پاسخ کلاینت", "İstemci yanıtı bekleniyor")
                            : "—"}
                      </p>
                      <p>
                        {a.printers.length} {ui("چاپگر شناسایی شده", "yazıcı bulundu")}
                      </p>
                    </div>
                    <div className="space-y-2">
                      {a.printers.map((name) => {
                        const p = data.printers.find(
                          (p) => p.agent_id === a.id && p.system_name === name,
                        );
                        return (
                          <button
                            key={name}
                            className="flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-sm hover:bg-primary/10"
                            onClick={() =>
                              setDraft({
                                ...(p ? { id: p.id } : {}),
                                agentId: a.id,
                                systemName: name,
                                label: p?.label ?? name,
                                paper: (p?.paper as Draft["paper"]) ?? "80",
                                copies: p?.copies ?? 1,
                                deptIds: p?.dept_ids ?? [],
                                active: p?.active ?? true,
                              })
                            }
                          >
                            <span dir="auto">{name}</span>
                            <span className="text-primary">
                              {p
                                ? ui("ویرایش بخش‌ها", "Bölümleri düzenle")
                                : ui("انتخاب بخش و کاغذ", "Bölüm ve kağıt seç")}
                            </span>
                          </button>
                        );
                      })}
                      {!a.printers.length && online && (
                        <p className="text-sm text-muted-foreground">
                          {ui(
                            "کامپیوتر وصل است، اما چاپگری پیدا نشد. در نصب‌کننده «چاپگرهای ویندوز» را باز و درایور دستگاه را نصب کنید.",
                            "Bilgisayar bağlı; yazıcı bulunamadı. Kurucudan Windows yazıcılarını açıp sürücüyü kurun.",
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void run("probe", { id: a.id })}
                      >
                        <Activity size={16} />
                        {ui("آزمون اتصال", "Bağlantıyı test et")}
                      </Button>
                      <Button
                        size="sm"
                        disabled={!a.printers.length}
                        onClick={() =>
                          setDraft({
                            agentId: a.id,
                            systemName: a.printers[0] ?? "",
                            label: a.printers[0] ?? "",
                            paper: "80",
                            copies: 1,
                            deptIds: [],
                            active: true,
                          })
                        }
                      >
                        {ui("انتخاب چاپگر و بخش", "Yazıcı ve bölüm seç")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={async () => {
                          if (await run("createAgent", { id: a.id })) {
                            setTab(1);
                          }
                        }}
                      >
                        {ui("کد اتصال جدید", "Yeni bağlantı kodu")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              ui(
                                "دسترسی این کامپیوتر باطل شود؟",
                                "Bu bilgisayarın erişimi iptal edilsin mi?",
                              ),
                            )
                          )
                            void run("revokeAgent", { id: a.id });
                        }}
                      >
                        {ui("قطع دسترسی", "Erişimi iptal et")}
                      </Button>
                    </div>
                  </section>
                );
              })}
          </div>
          {draft && (
            <form
              id="printer-setup-form"
              className="admin-tile space-y-4 p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await run("savePrinter", { printer: draft })) setDraft(null);
              }}
            >
              <h3 className="font-semibold">
                {ui("تنظیم چاپگر", "Yazıcı ayarları")} · {draft.systemName}
              </h3>
              <p className="text-sm text-muted-foreground">
                {ui(
                  "نام چاپگر، کاغذ و بخش‌هایی را که سفارششان باید اینجا چاپ شود انتخاب کنید. پس از ذخیره، دکمهٔ «ارسال فیش آزمایشی» فعال می‌شود.",
                  "Yazıcı adı, kağıt ve siparişleri burada yazdırılacak bölümleri seçin. Kaydettikten sonra test fişi gönderebilirsiniz.",
                )}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  {ui("چاپگر ویندوز / CUPS", "Windows / CUPS yazıcısı")}
                  <select
                    className="mt-2 w-full rounded-lg border bg-background p-3"
                    value={draft.systemName}
                    onChange={(e) => setDraft({ ...draft, systemName: e.target.value })}
                  >
                    {(data?.agents.find((a) => a.id === draft.agentId)?.printers ?? []).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {ui("نام نمایشی", "Görünen ad")}
                  <Input
                    required
                    value={draft.label}
                    onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                  />
                </label>
                <label>
                  {ui("کاغذ", "Kağıt")}
                  <select
                    className="mt-2 w-full rounded-lg border bg-background p-3"
                    value={draft.paper}
                    onChange={(e) =>
                      setDraft({ ...draft, paper: e.target.value as Draft["paper"] })
                    }
                  >
                    <option value="58">58 mm</option>
                    <option value="80">80 mm</option>
                    <option value="A4">A4</option>
                  </select>
                </label>
                <label>
                  {ui("تعداد نسخه", "Kopya sayısı")}
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={draft.copies}
                    onChange={(e) => setDraft({ ...draft, copies: Number(e.target.value) })}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-4">
                {db.depts.map((d) => (
                  <label key={d.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.deptIds.includes(d.id)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          deptIds: e.target.checked
                            ? [...draft.deptIds, d.id]
                            : draft.deptIds.filter((id) => id !== d.id),
                        })
                      }
                    />
                    {tl(d.name)}
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                />
                {ui("فعال", "Etkin")}
              </label>
              <div className="flex gap-3">
                <Button type="submit" disabled={busy}>
                  {ui("ذخیره", "Kaydet")}
                </Button>
                <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                  {ui("انصراف", "İptal")}
                </Button>
              </div>
            </form>
          )}
          <div className="space-y-3">
            {data?.printers.map((p) => (
              <div key={p.id} className="admin-tile space-y-3 p-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">
                      {p.label} {!p.active && ui("(غیرفعال)", "(devre dışı)")}
                    </h3>
                    <p className="text-xs leading-6 text-muted-foreground">
                      {data.agents.find((a) => a.id === p.agent_id)?.name} · {p.paper} · {p.copies}{" "}
                      {ui("نسخه", "kopya")}
                    </p>
                    <p className="text-sm">
                      {p.dept_ids
                        .map((id) => tl(db.depts.find((d) => d.id === id)?.name))
                        .join("، ") || ui("بدون بخش؛ فقط چاپ آزمایشی", "Bölüm yok; yalnızca test")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy || !p.active}
                      onClick={() => void run("test", { id: p.id })}
                    >
                      {ui("ارسال فیش آزمایشی", "Test fişi gönder")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDraft({
                          id: p.id,
                          agentId: p.agent_id,
                          systemName: p.system_name,
                          label: p.label,
                          paper: p.paper as Draft["paper"],
                          copies: p.copies,
                          deptIds: p.dept_ids,
                          active: p.active,
                        })
                      }
                    >
                      {ui("ویرایش", "Düzenle")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            ui(
                              "چاپگر آرشیو شود؟ سابقه حفظ می‌شود.",
                              "Yazıcı arşivlensin mi? Kayıtlar korunur.",
                            ),
                          )
                        )
                          void run("deletePrinter", { id: p.id });
                      }}
                    >
                      {ui("آرشیو", "Arşivle")}
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground" dir="auto">
                  {data.agents
                    .find((a) => a.id === p.agent_id)
                    ?.printer_states.find((s) => s.name === p.system_name)?.state ?? "—"}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs leading-6 text-muted-foreground">
            {ui(
              "متصل بودن یعنی کلاینت پاسخ می‌دهد. وضعیت چاپگر از سیستم‌عامل خوانده می‌شود؛ تأیید خروج کاغذ برای همهٔ مدل‌ها ممکن نیست.",
              "Bağlı durumu istemcinin yanıt verdiğini gösterir. Yazıcı durumu işletim sisteminden alınır; fiziksel çıktı her modelde doğrulanamaz.",
            )}
          </p>
        </div>
      )}
      {tab === 2 && (
        <div className="space-y-6">
          <div className="flex flex-wrap justify-between gap-3">
            <p className="text-sm">
              {ui(
                "آخرین ۱۰۰ رخداد؛ قطع ارتباط بعد از ۳۰ ثانیه نبود پیام سلامت تشخیص داده می‌شود.",
                "Son 100 olay; 30 saniye sinyal gelmezse kesinti algılanır.",
              )}
            </p>
            <Button variant="outline" onClick={downloadLogs}>
              <Download size={16} />
              {ui("دریافت لاگ اتصال", "Bağlantı kaydını indir")}
            </Button>
          </div>
          <div className="max-h-80 overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {[
                    ui("زمان هتل", "Otel saati"),
                    ui("کامپیوتر", "Bilgisayar"),
                    ui("رخداد", "Olay"),
                  ].map((t) => (
                    <th className="p-3 text-start" key={t}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data?.events.map((e) => (
                  <tr className="border-t" key={e.id}>
                    <td className="whitespace-nowrap p-3">{time(e.occurred_at)}</td>
                    <td className="p-3">
                      {data.agents.find((a) => a.id === e.agent_id)?.name ?? "—"}
                    </td>
                    <td className="p-3">{events(e.kind)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="font-semibold">{ui("صف و سابقهٔ چاپ", "Yazdırma kuyruğu ve geçmişi")}</h3>
          {!data?.jobs.length && (
            <p className="text-sm text-muted-foreground">
              {ui("هنوز کاری در صف ثبت نشده است.", "Henüz yazdırma işi yok.")}
            </p>
          )}
          {data?.jobs.map((j) => (
            <div
              className="admin-tile flex flex-wrap items-center justify-between gap-3 p-3"
              key={j.id}
            >
              <div>
                <p className="text-sm">
                  {data.printers.find((p) => p.id === j.printer_id)?.label ??
                    ui("چاپگر آرشیوشده", "Arşivlenmiş yazıcı")}{" "}
                  ·{" "}
                  {j.kind === "test"
                    ? ui("آزمایشی", "Test")
                    : j.kind === "reprint"
                      ? ui("چاپ مجدد", "Yeniden yazdırma")
                      : ui("سفارش", "Sipariş")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {time(j.created_at)} · {j.id.slice(0, 8)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-sm">
                  <p
                    className={
                      ["failed", "uncertain"].includes(j.status)
                        ? "text-destructive"
                        : "text-primary"
                    }
                  >
                    {status(j.status)}
                  </p>
                  {j.error && (
                    <small dir="ltr" className="block text-muted-foreground">
                      {j.error}
                    </small>
                  )}
                </div>
                {!["pending", "sent", "cancelled"].includes(j.status) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          ui(
                            "قبل از چاپ مجدد، خروجی قبلی را بررسی کنید. نسخهٔ جدید ارسال شود؟",
                            "Önce önceki çıktıyı kontrol edin. Yeni kopya gönderilsin mi?",
                          ),
                        )
                      )
                        void run("reprint", { id: j.id });
                    }}
                  >
                    {ui("چاپ مجدد", "Yeniden yazdır")}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
