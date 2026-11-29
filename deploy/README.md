# نصب مستقل ELY روی Ubuntu

این بسته دو حالت دارد:

- **انتقال هتل فعلی:** پوشهٔ `deploy/import` حاوی بکاپ و داده‌های به‌روز است؛ نصب‌کننده همه را یک‌بار و با کنترل checksum وارد می‌کند.
- **هتل تازه:** در نسخهٔ سورس GitHub پوشهٔ `deploy/import` وجود ندارد؛ دیتابیس تازه و منوی پایه ساخته و نام و رمز مدیر اصلی از شما گرفته می‌شود.

سرویس‌های برنامه، PostgreSQL، ورود کاربران، REST، فضای خصوصی عکس، Caddy و کنترل گواهی داخل Docker اجرا می‌شوند. اینترنت برای دریافت ایمیج‌ها، Gemini و Let's Encrypt لازم است.

## انتقال با فایل ZIP

روی Ubuntu LTS و در پوشه‌ای که ZIP را باز کرده‌اید:

```sh
sudo apt update && sudo apt install -y unzip
unzip ELY-Ubuntu-Transfer.zip
cd ely-hotel
sudo bash deploy/scripts/install.sh
```

نصب‌کننده Docker و پیش‌نیازها را نصب می‌کند، رمزهای داخلی تازه و تصادفی می‌سازد، ایمیج برنامه را می‌سازد، دیتابیس و عکس‌ها را منتقل و تعداد آن‌ها را بررسی می‌کند. رمزهای داخلی در `/etc/hotel-concierge/runtime.env` با مجوز `600` و خارج از سورس ذخیره می‌شوند؛ این فایل را محرمانه نگه دارید.

### حساب‌ها و داده‌های این انتقال

- ۲۳ حساب و پروفایل، ۱۴ سفارش با قیمت و زمان تاریخی بدون تغییر، گفتگوها، تنظیمات و سوابق مالی منتقل می‌شوند.
- چهار حساب موجود در بکاپ رسمی، رمز قبلی خود را حفظ می‌کنند.
- ۱۹ حساب جدیدتر در بکاپ رسمی نبودند؛ نصب برای همهٔ آن‌ها **یک رمز موقت دلخواه** می‌گیرد. رمز هنگام تایپ دیده نمی‌شود و در فایل ذخیره نمی‌گردد.
- هر ۱۰ عکس خصوصی منو منتقل و دوباره با Storage محلی ثبت می‌شوند.
- کلید Gemini و کلید رمزگذاری Cloud داخل ZIP قرار نگرفته‌اند. تنظیم مدل‌ها حفظ می‌شود، اما یک‌بار در «تنظیمات هوش مصنوعی» کلید Gemini را دوباره وارد کنید.
- نشست‌های ورود قبلی به‌دلیل کلید JWT تازه باطل می‌شوند؛ این مورد امن و طبیعی است.

## ورود امن اولیه

پورت عمومی 80 روی IP فقط صفحهٔ وضعیت نشان می‌دهد و فرم مدیریت را روی HTTP عمومی باز نمی‌کند. از کامپیوتر خودتان:

```sh
ssh -N -L 8080:127.0.0.1:8080 USER@SERVER_IP
```

سپس `http://localhost:8080` را باز کنید. اطلاعات هتل، لوگو، عکس‌ها و متن اسلایدها از پنل مدیر قابل‌تغییرند. برای HTTPS، در «سرور و امنیت» دامنه و ایمیل را وارد کنید؛ رکورد DNS باید به IP سرور برسد و پورت‌های TCP 80/443 در فایروال میزبان و شرکت سرور باز باشند. Caddy صدور و تمدید Let's Encrypt را انجام می‌دهد. میکروفون و ورود امن عمومی به HTTPS معتبر نیاز دارند.

## اجرا، توقف و به‌روزرسانی

```sh
sudo -i
export HOTEL_ENV_FILE=/etc/hotel-concierge/runtime.env
set -a; source "$HOTEL_ENV_FILE"; set +a
cd /PATH/TO/ely-hotel/deploy
docker compose --env-file "$HOTEL_ENV_FILE" ps
docker compose --env-file "$HOTEL_ENV_FILE" stop
docker compose --env-file "$HOTEL_ENV_FILE" up -d
```

اجرای دوبارهٔ `sudo bash deploy/scripts/install.sh` داده‌های موجود را حفظ می‌کند و فقط مهاجرت‌های جدید را با ledger و checksum اعمال می‌کند. **هرگز `docker compose down -v` نزنید**؛ volumeهای دیتابیس و عکس حذف می‌شوند. قبل از به‌روزرسانی از volumeها و `runtime.env` نسخهٔ پشتیبان بگیرید.

## آزمون‌های انجام‌شده روی بسته

- ساخت واقعی خروجی Node مستقل و اجرای سرور؛ پاسخ صفحهٔ ورود با HTTP 200.
- بازیابی داده روی PostgreSQL 17 ایزوله: ۲۳ حساب، ۲۳ identity، ۲۳ پروفایل و ۱۴ سفارش.
- اعتبار هش رمز موقت برای ۱۹ حساب، وجود ۱۱ مهاجرت و trigger امنیتی آخر.
- تطبیق کامل JSON همهٔ سفارش‌ها، قیمت‌های snapshot و زمان‌ها با خروجی به‌روز.
- ثبت سفارش آزمایشی با محاسبهٔ قیمت و سپس rollback؛ اجرای مجدد انتقال بدون تغییر داده.
- بررسی checksum بکاپ و همهٔ JSONها و عکس‌ها.


### Print connector v2 and per-hotel HTTPS (2026-11-23)

In setup step 6 or Manager > Technical settings, open Printer connections and Domain & HTTPS.
Each hotel supplies its own domain and certificate contact email. Configure public DNS A/AAAA and TCP 80/443 routing first. Local DNS can resolve that same name to the private hotel IP. Caddy obtains and renews free Let's Encrypt certificates. Keep the validation route reachable for renewals. The renewal button reloads/retries safely; it does not delete a valid certificate. DNS-01 automation is not included. Diagnostics run from this server, not from an external probe; check from mobile internet at commissioning.

For WSL-hosted servers, the page offers connect-wsl-https.ps1. Run as Administrator after reviewing existing TCP 80/443 listeners/forwarding. Re-run if WSL's IP changes. This does not configure the hotel's router or DNS provider.

Print clients initiate outbound HTTPS requests every three seconds. No inbound printer/client ports or provider-specific VPN are required. Pair using a single-use ten-minute code. Windows installer stores the key with machine DPAPI and installs a SYSTEM scheduled task; printers must be machine-visible. Linux installer supports Ubuntu/Debian/systemd, CUPS and distribution WeasyPrint. Keys and journals stay local. Retain journals when upgrading. Generate a fresh code for the same computer to reinstall. Revoke retired computers from the panel.

Protocol v2 requires migration 0021 and v2 clients. Old v1 agents must be reinstalled/paired; they cannot consume new jobs. Submitted means accepted by the print subsystem, not paper physically produced. Lost delivery confirmations become uncertain and never automatically reprint. An operator can inspect the printer and explicitly reprint. Disconnect detection uses a 30-second heartbeat deadline; the log distinguishes that estimate from observation time. Long disconnected periods are reconstructed on the next panel/client request.

Checks completed on an isolated restored database: pairing expiry/reuse/authorization, lease ownership, terminal result idempotence, stale delivery uncertainty, connection transitions, signed HTTPS control and replay rejection. PDF and Windows preview tests do not certify a physical printer. Public certificate issuance awaits the hotel's real domain and routing.

### Secure AI connection (2026-11-24)

Manager > Technical settings > AI connection, or Super-admin > Connections > Secure internet connection, accepts a UTF-8 `.txt`/`.json` file or pasted connection text. Supported inputs are a single VLESS/Trojan link or a JSON outbound using VLESS, VMess, Trojan, Shadowsocks, SOCKS or HTTP. Subscription URLs, chained proxies and insecure TLS profiles are rejected. Uploaded listeners, API listeners, logging and routing rules are not installed.

The `secure-link` container is private, non-root and read-only except its encrypted state volume and temporary runtime directory. It routes only server Gemini HTTP requests and the constrained guest Live WebSocket endpoint. LAN, printing, authentication and hotel data stay on their existing paths. With no configuration, the service uses the direct route. Once the secure route is enabled, a failed connection does not silently fall back to direct. The test button checks TLS reachability, not account credit, model entitlement or a complete voice call.

Retain `securelinkstate` together with `HOTEL_CONTROL_KEY` in protected installation backups; losing or rotating that key requires reimporting the connection configuration. The enabled profile is restored on service startup, and stopped core processes are retried every 15 seconds. Changing a profile should be done outside active voice calls. Status distinguishes a running process from a successful reachability test. The supplied core binary targets Linux x86-64; see `secure-link/provenance.json` and the retained upstream license. No operator credentials are bundled.
