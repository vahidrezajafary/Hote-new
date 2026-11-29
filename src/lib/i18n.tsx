import { apiMenuLocale } from "./menu-locale.functions";
import { shareSnapshot } from "./shared-snapshot";
import {businessOf,locationLabel,type Business} from "./business";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { entries } from "./assistant-settings";
import { assistantLabels } from "./assistant-labels";

export const BUNDLED_LANGS = [
  { code: "fa", label: "فارسی", short: "FA", country: "IR", rtl: true },
  { code: "en", label: "English", short: "EN", country: "GB", rtl: false },
  { code: "ar", label: "العربية", short: "AR", country: "SA", rtl: true },
  { code: "tr", label: "Türkçe", short: "TR", country: "TR", rtl: false },
  { code: "ru", label: "Русский", short: "RU", country: "RU", rtl: false },
  { code: "zh", label: "中文", short: "ZH", country: "CN", rtl: false },
  { code: "de", label: "Deutsch", short: "DE", country: "DE", rtl: false },
  { code: "fr", label: "Français", short: "FR", country: "FR", rtl: false },
  { code: "es", label: "Español", short: "ES", country: "ES", rtl: false },
  { code: "it", label: "Italiano", short: "IT", country: "IT", rtl: false },
  { code: "pt", label: "Português", short: "PT", country: "PT", rtl: false },
  { code: "ja", label: "日本語", short: "JA", country: "JP", rtl: false },
  { code: "ko", label: "한국어", short: "KO", country: "KR", rtl: false },
  { code: "hi", label: "हिन्दी", short: "HI", country: "IN", rtl: false },
  { code: "ur", label: "اردو", short: "UR", country: "PK", rtl: true },
  { code: "id", label: "Bahasa Indonesia", short: "ID", country: "ID", rtl: false },
  { code: "ms", label: "Bahasa Melayu", short: "MS", country: "MY", rtl: false },
  { code: "nl", label: "Nederlands", short: "NL", country: "NL", rtl: false },
  { code: "az", label: "Azərbaycan", short: "AZ", country: "AZ", rtl: false },
  { code: "hy", label: "Հայերեն", short: "HY", country: "AM", rtl: false },
] as const;
export type Lang = (typeof entries)[number][0];
export const LANGS = [...BUNDLED_LANGS, ...entries.filter(([code]) => !BUNDLED_LANGS.some(l => l.code === code)).map(([code, country]) => ({ code, country, label: new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code, short: code.toUpperCase(), rtl: ["he", "ku", "ps", "sd", "ug", "yi"].includes(code) }))];
export const LANG_CODES = LANGS.map((l) => l.code) as unknown as [Lang, ...Lang[]];
/** Core languages are always stored; the others are optional and fall back to English. */
export type CoreLang = "en" | "ar" | "fa";
export type L3 = Record<CoreLang, string> & Partial<Record<Lang, string>>;
export const isRtl = (l: Lang) => LANGS.some((x) => x.code === l && x.rtl);
export const langName = (l: string) => LANGS.find((x) => x.code === l)?.label ?? l;

const D = {
  guest_loading: ["Loading…", "جارٍ التحميل…", "در حال بارگذاری…"],
  guest_offline: ["Could not connect", "تعذّر الاتصال", "ارتباط برقرار نشد"],
  guest_retry: ["Try again", "أعد المحاولة", "تلاش دوباره"],
  guest_setup: ["Getting ready", "جارٍ التجهيز", "در حال آماده‌سازی مجموعه"],
  guest_setup_details: ["Services will be available once setup is complete.", "ستتوفر الخدمات بعد اكتمال الإعداد.", "خدمات پس از تکمیل راه‌اندازی در دسترس قرار می‌گیرند."],
  installer_login: ["Installer sign-in", "تسجيل دخول مسؤول الإعداد", "ورود مسئول راه‌اندازی"],
  guest_no_setup_access: ["This account does not have setup access.", "لا يملك هذا الحساب صلاحية الإعداد.", "این حساب دسترسی راه‌اندازی ندارد."],

  guest_theme: ["Switch between light and dark mode", "التبديل بين الوضع الفاتح والداكن", "تغییر حالت روشن و تاریک"],
  guest_table: ["Table", "الطاولة", "میز"],
  guest_counter: ["Pickup point", "نقطة الاستلام", "نقطهٔ تحویل سفارش"],

  retry: ["Retry translation", "أعد محاولة الترجمة", "تلاش دوباره برای ترجمه"],
  voice_order_signin: ["Sign in to order. You can keep chatting without signing in.", "سجّل الدخول للطلب. يمكنك مواصلة المحادثة دون تسجيل الدخول.", "برای ثبت سفارش وارد شوید. می‌توانید بدون ورود به گفتگو ادامه دهید."],
  still_waiting: ["Thanks for waiting", "شكرًا لانتظارك", "ممنون که منتظری"],

  qty_down: ["Decrease quantity", "تقليل الكمية", "کم کردن تعداد"],
  qty_up: ["Increase quantity", "زيادة الكمية", "افزایش تعداد"],
  cart_close: ["Close", "إغلاق", "بستن"],
  cart_changed: ["Menu changed. Please review your cart.", "تغيّرت القائمة. يرجى مراجعة السلة.", "منو تغییر کرده؛ سبد را دوباره بررسی کنید"],
  service_request: ["Request service", "طلب خدمة", "ثبت درخواست"],
  delivery_location: ["Delivery location", "مكان التسليم", "محل تحویل"],
  delivery_room_number: ["Room number", "رقم الغرفة", "شماره اتاق"],
  page_back: ["Previous page", "الصفحة السابقة", "صفحه قبل"],
  page_forward: ["Next page", "الصفحة التالية", "صفحه بعد"],
  language_search: ["Search languages", "ابحث عن لغة", "جستجوی زبان"],
  delivery_restaurant: ["Restaurant table", "طاولة المطعم", "میز رستوران"],
  delivery_room: ["My room", "غرفتي", "اتاق خودم"],
  delivery_lobby: ["Lobby", "الردهة", "لابی"],
  delivery_pool: ["Poolside", "بجانب المسبح", "کنار استخر"],
  delivery_other: ["Another room", "غرفة أخرى", "اتاق دیگر"],

  guest_menu_search: ["Search food or services…", "ابحث عن طعام أو خدمة…", "جست‌وجوی غذا یا خدمت…"],
  guest_menu_no_results: ["No matching items", "لا توجد نتائج مطابقة", "موردی با این جست‌وجو پیدا نشد"],
  deployment_settings: ["Server & security", "الخادم والأمان", "سرور و امنیت"],
  deployment_domain: ["Domain", "النطاق", "دامنه"],
  deployment_domain_only: ["Domain-only web access", "الدخول عبر النطاق فقط", "دسترسی وب فقط از دامنه"],
  deployment_terms: ["Accept Let's Encrypt terms", "قبول شروط Let's Encrypt", "پذیرش شرایط Let's Encrypt"],
  deployment_enable: ["Activate HTTPS", "تفعيل HTTPS", "فعال‌سازی HTTPS"],
  deployment_renew: ["Check renewal", "فحص التجديد", "بررسی تمدید"],
  deployment_expiry: ["Certificate expiry", "انتهاء الشهادة", "انقضای گواهی"],
  deployment_days: ["Days remaining", "الأيام المتبقية", "روزهای باقی‌مانده"],
  deployment_issuer: ["Issuer", "الجهة المصدرة", "صادرکننده"],
  deployment_unavailable: ["Server controls are available in the independent installation, not in this hosted preview.", "إعدادات الخادم متاحة في التثبيت المستقل فقط.", "کنترل سرور در نصب مستقل فعال است، نه در این پیش‌نمایش میزبانی‌شده."],
  deployment_error: ["Check DNS, server ports and certificate status.", "تحقق من DNS والمنافذ والشهادة.", "DNS، پورت‌های سرور و وضعیت گواهی را بررسی کنید."],
  hotel_settings: ["Hotel settings", "إعدادات الفندق", "تنظیمات هتل"],
  hotel_name: ["Brand name", "اسم العلامة", "نام برند"],
  hotel_hotelName: ["Hotel name", "اسم الفندق", "نام مجموعه"],
  hotel_email: ["Email", "البريد الإلكتروني", "ایمیل"],
  hotel_phone: ["Phone", "الهاتف", "تلفن"],
  hotel_address: ["Address", "العنوان", "آدرس"],
  hotel_footer: ["Footer text", "نص التذييل", "متن پایین صفحات"],
  hotel_logo: ["Logo", "الشعار", "لوگو"],
  accounts: ["Accounts", "الحسابات", "حساب‌ها"],
  role_department_manager: ["Department manager", "مدير القسم", "مدیر دپارتمان"],
  search_accounts: ["Search accounts", "بحث الحسابات", "جستجوی حساب‌ها"],
  edit_account: ["Edit account", "تعديل الحساب", "ویرایش حساب"],
  account_active: ["Active account", "حساب نشط", "حساب فعال"],
  account_enabled: ["Active", "نشط", "فعال"],
  account_disabled: ["Disabled", "معطل", "غیرفعال"],
  reset_password: ["New password (optional)", "كلمة مرور جديدة (اختياري)", "رمز جدید (اختیاری)"],
  account_error: ["Could not save. Check unique username, role, room and password strength.", "تعذر الحفظ. تحقق من البيانات وقوة كلمة المرور.", "ذخیره نشد؛ یکتایی نام کاربری، نقش، اتاق و قدرت رمز را بررسی کنید."],
  last_admin_error: ["The last active administrator cannot be disabled.", "لا يمكن تعطيل آخر مدير نشط.", "آخرین مدیر فعال قابل غیرفعال‌سازی نیست."],
  change_password: ["Change your initial password", "غيّر كلمة المرور الأولية", "رمز اولیه را تغییر دهید"],
  current_password: ["Current password", "كلمة المرور الحالية", "رمز فعلی"],
  new_password: ["New password", "كلمة مرور جديدة", "رمز جدید"],
  confirm_password: ["Confirm password", "تأكيد كلمة المرور", "تکرار رمز جدید"],
  password_error: ["Check current password and matching new passwords (10+ characters, upper/lowercase, number and symbol).", "تحقق من كلمة المرور الحالية والجديدة (10 أحرف، كبيرة وصغيرة ورقم ورمز).", "رمز فعلی و تکرار رمز جدید را بررسی کنید؛ حداقل ۱۰ کاراکتر، حرف بزرگ و کوچک، عدد و نماد لازم است."],
  finance: ["Cash desk & shifts", "الصندوق والورديات", "صندوق و شیفت‌ها"],
  cash: ["Cash", "نقد", "نقدی"],
  card_payment: ["Card terminal", "جهاز البطاقة", "کارت‌خوان"],
  opening_cash: ["Opening cash", "رصيد افتتاحي", "موجودی نقد آغازین"],
  open_shift: ["Open shift", "فتح وردية", "شروع شیفت"],
  close_shift: ["End shift & send report", "إنهاء الوردية وإرسال التقرير", "پایان شیفت و ارسال گزارش"],
  opening_card: ["Opening card terminal balance", "رصيد جهاز البطاقة الافتتاحي", "موجودی آغازین کارت‌خوان"],
  expected_amount: ["System expected", "المتوقع حسب النظام", "مبلغ مورد انتظار سیستم"],
  shift_payments: ["Received this shift", "المستلم في هذه الوردية", "دریافتی این شیفت"],
  legacy_hidden: ["older orders without a price snapshot are hidden", "طلبات قديمة بدون سعر محفوظ مخفية", "سفارش قدیمی بدون قیمت ثبت‌شده پنهان شد"],
  err_discrepancy_note_required: ["Counted amount differs from the system — write an explanation (min 3 characters).", "المبلغ المعدود يختلف عن النظام — اكتب توضيحاً.", "مبلغ شمارش‌شده با سیستم فرق دارد؛ توضیح اختلاف را بنویسید (حداقل ۳ حرف)."],
  err_shift_already_open: ["A shift is already open for this department.", "توجد وردية مفتوحة لهذا القسم.", "برای این بخش یک شیفت باز وجود دارد."],
  err_overpayment: ["Amount is more than the remaining balance.", "المبلغ أكبر من المتبقي.", "مبلغ بیشتر از مانده سفارش است."],
  err_refund_invalid: ["Refund exceeds paid amount or reason is missing.", "الاسترداد أكبر من المدفوع أو السبب مفقود.", "مبلغ برگشتی بیش از پرداختی است یا دلیل وارد نشده."],
  err_amount_invalid: ["Enter a valid amount.", "أدخل مبلغاً صحيحاً.", "مبلغ معتبر وارد کنید."],
  err_order_not_payable: ["This order cannot be paid (not delivered yet).", "لا يمكن دفع هذا الطلب.", "این سفارش قابل پرداخت نیست (هنوز تحویل نشده)."],
  err_shift_not_open: ["Start a shift first.", "ابدأ وردية أولاً.", "اول شیفت را شروع کنید."],
  err_Forbidden: ["You don't have permission for this.", "ليست لديك صلاحية.", "دسترسی این کار را ندارید."],
  counted_cash: ["Counted cash", "النقد المعدود", "نقد شمارش‌شده"],
  counted_card: ["Card terminal total", "إجمالي جهاز البطاقة", "جمع کارت‌خوان"],
  payment_record: ["Record payment", "تسجيل الدفع", "ثبت دریافت"],
  refund: ["Record refund", "تسجيل استرداد", "ثبت برگشت وجه"],
  pending_approval: ["Pending approval", "بانتظار الموافقة", "منتظر تأیید مدیر"],
  shift_open: ["Open", "مفتوحة", "باز"],
  shift_approved: ["Approved", "معتمدة", "تأییدشده"],
  shift_returned: ["Returned for correction", "أعيدت للتصحيح", "برگشت برای اصلاح"],
  approve_report: ["Approve", "اعتماد", "تأیید گزارش"],
  return_report: ["Return for correction", "إعادة للتصحيح", "برگشت برای اصلاح"],
  finance_note: ["Explanation / handover note", "شرح / ملاحظة التسليم", "توضیح / یادداشت تحویل"],
  finance_error: ["Action failed. Check permissions, shift state, unpaid balance and discrepancy explanation.", "فشل الإجراء. تحقق من الصلاحيات والمبالغ والشرح.", "ثبت نشد؛ دسترسی، وضعیت شیفت، مانده بدهی و توضیح اختلاف را بررسی کنید."],
  unpaid: ["Unpaid balance", "المبلغ المتبقي", "مانده پرداخت‌نشده"],
  legacy_order: ["Archived order — historical price unavailable", "طلب مؤرشف — السعر التاريخي غير متوفر", "سفارش قدیمی؛ قیمت تاریخی قابل تأیید نیست"],
  report_date: ["Work date", "تاريخ العمل", "تاریخ کاری"],
  export_csv: ["Export CSV", "تصدير CSV", "خروجی CSV"],
  discrepancy: ["Difference", "الفرق", "اختلاف"],
  expected_cash: ["Expected cash", "النقد المتوقع", "نقد مورد انتظار"],
  shift_report: ["Shift report", "تقرير الوردية", "گزارش شیفت"],
  sold_items: ["Sold items", "الأصناف المباعة", "اقلام فروخته‌شده"],
  quantity: ["Quantity", "الكمية", "تعداد"],
  previous_shift: ["Previous handover", "تسليم سابق", "تحویل از شیفت قبلی"],

  menu_photo: ["Photo", "الصورة", "عکس"],
  menu_upload: ["Upload / replace photo", "رفع / استبدال الصورة", "بارگذاری / تعویض عکس"],
  menu_uploading: ["Uploading…", "جارٍ الرفع…", "در حال بارگذاری…"],
  menu_image_error: ["Choose a JPG, PNG or WebP photo up to 5 MB", "اختر صورة JPG أو PNG أو WebP حتى 5 ميغابايت", "عکس JPG، PNG یا WebP تا ۵ مگابایت انتخاب کنید"],
  menu_save_error: ["Could not save. Please try again.", "تعذر الحفظ. حاول مجددًا.", "ذخیره نشد؛ دوباره تلاش کنید."],
  menu_saved: ["Item saved", "تم حفظ العنصر", "آیتم ذخیره شد"],
  menu_food: ["Food", "طعام", "غذا"],
  menu_service: ["Service", "خدمة", "خدمت"],
  menu_delete_confirm: ["Delete this item from the menu?", "حذف هذا العنصر من القائمة؟", "این آیتم از منو حذف شود؟"],
  menu_required: ["Enter a name and a valid non-negative price", "أدخل اسمًا وسعرًا صالحًا غير سالب", "نام و قیمت معتبر صفر یا بیشتر وارد کنید"],
  menu_empty: ["No items in this department", "لا توجد عناصر في هذا القسم", "هنوز آیتمی در این بخش نیست"],
  menu_saving: ["Saving…", "جارٍ الحفظ…", "در حال ذخیره…"],
  sup_title: ["Online help", "المساعدة المباشرة", "پشتیبانی آنلاین"],
  sup_bot: ["Talking robot", "الروبوت الناطق", "ربات سخن‌گو"],
  assistant_hello: ["Hello! I'm here.", "مرحباً! أنا هنا.", "سلام! من اینجام."],
  assistant_ready: ["Ready when you are", "جاهز عندما تكون مستعداً", "آماده‌ام، هر وقت تو بخوای"],
  assistant_you: ["You", "أنت", "شما"],
  assistant_languages: ["Assistant conversation languages", "لغات محادثة المساعد", "زبان‌های گفتگوی ربات"],
  assistant_language_scope: ["99-language catalog · voice availability depends on the selected model. Interface: Persian, Arabic and English.", "قائمة 99 لغة · توفر الصوت يعتمد على النموذج المختار. الواجهة: الفارسية والعربية والإنجليزية.", "فهرست ۹۹ زبان · پشتیبانی صوتی به مدل انتخاب‌شده بستگی دارد. زبان‌های محیط: فارسی، عربی و انگلیسی."],
  assistant_priority: ["Persian · Arabic · English", "الفارسية · العربية · الإنجليزية", "فارسی · عربی · انگلیسی"],
  assistant_all_languages: ["Select all 99", "اختيار جميع اللغات الـ99", "انتخاب هر ۹۹ زبان"],
  assistant_find_language: ["Find a language", "ابحث عن لغة", "جستجوی زبان"],
  assistant_flag: ["Country flag", "علم البلد", "پرچم کشور"],
  assistant_country_flags: ["Mascot display flags", "أعلام عرض الروبوت", "پرچم‌های نمایشی ربات"],
  assistant_show_belly: ["Show on robot belly", "إظهار على بطن الروبوت", "نمایش داخل شکم ربات"],
  assistant_all_flags: ["Select all", "تحديد الكل", "انتخاب همه"],
  assistant_hide_flags: ["Disable all", "إلغاء تحديد الكل", "غیرفعال‌سازی همه"],
  assistant_clear_search: ["Clear search", "مسح البحث", "پاک‌کردن جستجو"],
  assistant_no_countries: ["No countries found", "لم يتم العثور على بلد", "کشوری پیدا نشد"],
  assistant_find_country: ["Find a country", "ابحث عن بلد", "جستجوی کشور"],
  assistant_language_required: ["Select at least one language", "اختر لغة واحدة على الأقل", "حداقل یک زبان انتخاب کنید"],
  assistant_speaking: ["Speaking", "يتحدث", "در حال صحبت"],
  assistant_order_saved: ["Order confirmed", "تم تأكيد الطلب", "سفارش ثبت شد"],
  sup_bot_desc: ["Ask by voice about food, drinks, prices and hotel services — answers come from the hotel's live data.", "اسأل صوتياً عن الطعام والمشروبات والأسعار وخدمات الفندق — الإجابات من بيانات الفندق.", "با صدا درباره غذا، نوشیدنی، قیمت‌ها و خدمات هتل بپرسید — پاسخ‌ها از اطلاعات به‌روز هتل است."],
  sup_depts: ["Chat with departments", "تحدث مع الأقسام", "گفتگو با بخش‌ها"],
  sup_calls: ["Direct call", "اتصال مباشر", "تماس مستقیم"],
  sup_depts_desc: ["Write in your language; staff read it in theirs and replies come back translated.", "اكتب بلغتك؛ يقرأها الموظفون بلغتهم وتصلك الردود مترجمة.", "به زبان خودتان بنویسید؛ پرسنل به زبان خودشان می‌خوانند و پاسخ ترجمه‌شده برمی‌گردد."],
  sup_start: ["Start chat", "ابدأ المحادثة", "شروع گفتگو"],
  sup_signin: ["Sign in to chat with the hotel", "سجّل الدخول للتحدث مع الفندق", "برای گفتگو با هتل وارد شوید"],
  ai_settings: ["AI & languages", "الذكاء الاصطناعي واللغات", "هوش مصنوعی و زبان‌ها"],
  ai_key: ["Replace Gemini API key", "استبدال مفتاح Gemini", "جایگزینی کلید Gemini"],
  ai_configured: ["Key configured", "المفتاح مُعدّ", "کلید تنظیم شده"],
  ai_not_configured: ["Key not configured", "المفتاح غير مُعدّ", "کلید تنظیم نشده"],
  ai_dept_language: ["Staff message translation language", "لغة ترجمة رسائل الموظفين", "زبان دریافت پیام کارکنان"],
  ai_text_model: ["Translation model", "نموذج الترجمة", "مدل ترجمه"],
  ai_live_model: ["Live voice model", "نموذج الصوت المباشر", "مدل صوت زنده"],
  ai_model_auto: ["Select automatically after key verification", "اختيار تلقائي بعد التحقق من المفتاح", "انتخاب خودکار پس از بررسی کلید"],
  ai_saving: ["Verifying & saving…", "جارٍ التحقق والحفظ…", "در حال بررسی و ذخیره…"],
  ai_saved: ["Settings saved", "تم حفظ الإعدادات", "تنظیمات ذخیره شد"],
  ai_missing_key: ["Gemini is not configured yet", "لم يتم إعداد Gemini بعد", "اتصال Gemini هنوز تنظیم نشده است"],
  ai_model_unavailable: ["The selected Gemini model is unavailable", "نموذج Gemini المحدد غير متاح", "مدل انتخاب‌شده Gemini در دسترس نیست"],
  ai_provider_denied: ["Google denied access; the manager must check the key and account", "رفض Google الوصول؛ على المدير التحقق من المفتاح والحساب", "Google دسترسی را رد کرده؛ مدیر باید کلید و دسترسی حساب را بررسی کند"],
  ai_quota: ["Google usage quota reached", "تم بلوغ حصة استخدام Google", "سهمیه استفاده Google به پایان رسیده است"],
  ai_translation_failed: ["Translation unavailable; original message saved", "الترجمة غير متاحة؛ تم حفظ الأصل", "ترجمه در دسترس نیست؛ اصل پیام ذخیره شده است"],
  ai_pending: ["Translating…", "جارٍ الترجمة…", "در حال ترجمه…"],
  ai_voice: ["Hotel voice assistant", "المساعد الصوتي للفندق", "دستیار صوتی هتل"],
  ai_start_voice: ["Start conversation", "ابدأ المحادثة", "شروع مکالمه"],
  ai_stop_voice: ["End conversation", "إنهاء المحادثة", "پایان مکالمه"],
  ai_connecting: ["Connecting…", "جارٍ الاتصال…", "در حال اتصال…"],
  ai_listening: ["Listening", "يستمع", "در حال شنیدن"],
  ai_microphone: ["Microphone access unavailable", "الوصول للميكروفون غير متاح", "دسترسی به میکروفون ممکن نیست"],
  ai_call: ["Translated voice call", "مكالمة صوتية مترجمة", "تماس صوتی ترجمه‌شده"],
  ai_interpreter_model: ["Speech interpretation model", "نموذج الترجمة الصوتية", "مدل ترجمه گفتار"],
  ai_call_busy: ["A call is already in progress", "هناك مكالمة جارية بالفعل", "یک تماس در حال انجام است"],
  ai_incoming_call: ["Incoming guest call", "مكالمة واردة من ضيف", "تماس ورودی مهمان"],
  ai_accept_call: ["Answer call", "الرد على المكالمة", "پاسخ به تماس"],
  ai_reject_call: ["Decline", "رفض", "رد تماس"],
  ai_ringing: ["Waiting for the department", "بانتظار القسم", "در انتظار پاسخ بخش"],
  ai_call_active: ["Call in progress", "المكالمة جارية", "تماس برقرار است"],
  ai_call_network: ["Voice connection failed on this network", "فشل الاتصال الصوتي على هذه الشبكة", "اتصال صوتی در این شبکه برقرار نشد"],
  nav_home: ["Home", "الرئيسية", "خانه"],
  nav_login: ["Sign in", "تسجيل الدخول", "ورود"],
  nav_logout: ["Sign out", "تسجيل الخروج", "خروج"],
  send: ["Send", "إرسال", "ارسال"], login_title: ["Welcome back", "مرحبًا بعودتك", "خوش آمدید"], login_sub: ["Sign in to your ELY panel", "سجّل الدخول إلى لوحة ELY", "به پنل ELY وارد شوید"],
  username: ["Username", "اسم المستخدم", "نام کاربری"], password: ["Password", "كلمة المرور", "رمز عبور"],
  login_err: ["Wrong username or password", "اسم المستخدم أو كلمة المرور غير صحيحة", "نام کاربری یا رمز اشتباه است"],
  role_admin: ["Manager", "المدير", "مدیر"], role_staff: ["Staff", "موظف", "کارمند"], role_guest: ["Guest", "ضيف", "مهمان"],
  hello: ["Hello", "مرحبًا", "سلام"], room: ["Room", "غرفة", "اتاق"],
  guest_home_sub: ["What can we do for you today?", "كيف يمكننا خدمتك اليوم؟", "امروز چه کاری برایتان انجام دهیم؟"],
  my_requests: ["My requests", "طلباتي", "درخواست‌های من"],
  add: ["Add", "أضف", "افزودن"], cart: ["Your order", "طلبك", "سفارش شما"], total: ["Total", "المجموع", "جمع کل"],
  note_ph: ["Notes (allergies, preferences...)", "ملاحظات (حساسية، تفضيلات...)", "توضیحات (حساسیت، سلیقه...)"],
  place_order: ["Place order", "إرسال الطلب", "ثبت سفارش"], empty_cart: ["Nothing added yet", "لم تتم إضافة شيء", "هنوز چیزی اضافه نشده"],
  view_order: ["View order", "عرض الطلب", "مشاهده سفارش"], items_n: ["items", "عناصر", "مورد"], tap_zoom: ["Tap photo to enlarge", "اضغط على الصورة للتكبير", "برای بزرگ‌نمایی روی عکس بزنید"],
  order_sent: ["Sent! Track it in My requests.", "تم الإرسال! تابعه في طلباتي.", "ارسال شد! در «درخواست‌های من» پیگیری کنید."],
  hot: ["Hot drinks", "مشروبات ساخنة", "نوشیدنی گرم"], cold: ["Cold drinks", "مشروبات باردة", "نوشیدنی سرد"],
  laundry_pick: ["Choose services", "اختر الخدمات", "خدمات را انتخاب کنید"], pickup_time: ["Pickup time", "وقت الاستلام", "زمان جمع‌آوری"],
  reception_pick: ["Quick requests", "طلبات سريعة", "درخواست‌های سریع"], free_msg: ["Or write a message", "أو اكتب رسالة", "یا پیام بنویسید"],
  send_request: ["Send request", "إرسال الطلب", "ارسال درخواست"],
  st_new: ["Received", "مستلم", "ثبت شد"], st_progress: ["In progress", "قيد التنفيذ", "در حال انجام"], st_done: ["Delivered", "تم التسليم", "تحویل شد"], st_cancelled: ["Cancelled", "ملغي", "لغو شد"],
  no_requests: ["No requests yet", "لا توجد طلبات", "هنوز درخواستی نیست"],
  chat_ph: ["Type a message...", "اكتب رسالة...", "پیام بنویسید..."],
  quick_replies: ["Quick replies", "ردود سريعة", "پاسخ‌های سریع"],
  translated_from: ["Original", "الأصل", "متن اصلی"],
  spell_fixed: ["Spelling corrected", "تم تصحيح الإملاء", "املا اصلاح شد"],
  inbox: ["Inbox", "الوارد", "صندوق"], all: ["All", "الكل", "همه"],
  start: ["Start", "ابدأ", "شروع"], deliver: ["Mark delivered", "تم التسليم", "تحویل شد"], cancel: ["Cancel", "إلغاء", "لغو"],
  enable_notif: ["Enable desktop alerts", "تفعيل التنبيهات", "فعال‌سازی نوتیفیکیشن"], notif_on: ["Alerts on", "التنبيهات مفعلة", "هشدارها فعال"],
  new_request: ["New request", "طلب جديد", "درخواست جدید"], new_message: ["New message", "رسالة جديدة", "پیام جدید"],
  select_ticket: ["Select a request to view details", "اختر طلبًا لعرض التفاصيل", "یک درخواست را برای جزئیات انتخاب کنید"],
  overview: ["Overview", "نظرة عامة", "نمای کلی"], orders: ["Orders", "الطلبات", "سفارش‌ها"], departments: ["Departments", "الأقسام", "بخش‌ها"], users: ["Users", "المستخدمون", "کاربران"], menu: ["Menu", "القائمة", "منو"],
  today_orders: ["Orders today", "طلبات اليوم", "سفارش‌های امروز"], open_req: ["Open requests", "طلبات مفتوحة", "درخواست‌های باز"], revenue: ["Revenue", "الإيرادات", "درآمد"], guests_n: ["Guests", "الضيوف", "مهمانان"],
  name: ["Name", "الاسم", "نام"], role: ["Role", "الدور", "نقش"], dept: ["Department", "القسم", "بخش"], language: ["Language", "اللغة", "زبان"], price: ["Price", "السعر", "قیمت"], category: ["Category", "الفئة", "دسته"],
  create: ["Create", "إنشاء", "ایجاد"], delete: ["Delete", "حذف", "حذف"], new_user: ["New account", "حساب جديد", "حساب جدید"], new_dept: ["New department", "قسم جديد", "بخش جدید"], new_item: ["Add menu item", "إضافة صنف أو خدمة", "افزودن کالا یا خدمت"],
  back_site: ["Back to site", "العودة للموقع", "بازگشت به سایت"],
  conversation: ["Conversation", "المحادثة", "گفتگو"],
  no_guest_found: ["No guest found", "لم يتم العثور على ضيف", "مهمانی با این نام یا اتاق پیدا نشد"],
  new_order_for_guest: ["New guest order", "طلب جديد للضيف", "ثبت درخواست برای مهمان"],
  select_guest_room: ["Guest name or room number", "اسم الضيف أو رقم الغرفة", "نام مهمان یا شماره اتاق"],
  order_created_by: ["Registered by", "سجّله", "ثبت‌کننده"],
  order_creator_unknown: ["Legacy order — creator not recorded", "طلب قديم — المسجّل غير موثق", "درخواست قدیمی — ثبت‌کننده ثبت نشده"],
  no_access: ["Access denied", "لا تملك صلاحية", "دسترسی ندارید"],
  sweets: ["Sweets & desserts", "حلويات", "شیرینی و دسر"],
  hall_bookings: ["Hall bookings", "حجوزات القاعات", "رزرو سالن‌ها"],
  booking_time: ["Date & time", "التاريخ والوقت", "تاریخ و ساعت"],
  session_time: ["Preferred time", "الوقت المفضل", "ساعت دلخواه"],
  portal_welcome: ["Welcome to", "مرحبًا بك في", "به اینجا خوش آمدید"],
  portal_sub: ["Order food, tea and coffee, book the spa or a hall, and talk to reception — all in your own language.", "اطلب الطعام والشاي والقهوة، واحجز السبا أو قاعة، وتواصل مع الاستقبال — بلغتك.", "غذا، چای و قهوه سفارش دهید، سونا یا سالن رزرو کنید و با پذیرش حرف بزنید — همه به زبان خودتان."],
  auto_translate: ["Translate from Persian", "ترجمة من الفارسية", "ترجمهٔ خودکار از فارسی"],
  auto_translate_hint: ["Persian reference · active menu languages", "المرجع الفارسي · لغات القائمة النشطة", "مرجع فارسی · زبان‌های فعال این منو"],
  auto_translate_done: ["Translated — review and save", "تمت الترجمة — راجع واحفظ", "ترجمه شد؛ بررسی و ذخیره کنید"],
  auto_translate_error: ["Translation failed. Check AI settings.", "فشلت الترجمة. تحقق من إعدادات الذكاء الاصطناعي.", "ترجمه انجام نشد؛ تنظیمات هوش مصنوعی را بررسی کنید."],
  home_slides: ["Homepage", "الصفحة الرئيسية", "صفحهٔ اصلی"],
  portal_services: ["Hotel services", "خدمات الفندق", "خدمات هتل"],
  my_panel: ["My panel", "لوحتي", "پنل من"],
  guest_only: ["Only guest accounts can place orders", "الطلب متاح لحسابات النزلاء فقط", "فقط حساب مهمان می‌تواند سفارش ثبت کند"],
  halls_note: ["Hall requests go directly to the hotel manager.", "تذهب طلبات القاعات مباشرة إلى مدير الفندق.", "درخواست سالن‌ها مستقیم برای مدیر هتل ارسال می‌شود."],
  add_to_order: ["Add to order", "أضف إلى الطلب", "افزودن به سفارش"],
  update_order: ["Update order", "تحديث الطلب", "به‌روزرسانی سفارش"],
  remove_item: ["Remove", "إزالة", "حذف"],
  hotel_pulse: ["Hotel pulse", "نبض الفندق", "نبض هتل"],
  order_activity: ["Order activity", "نشاط الطلبات", "روند سفارش‌ها"],
  request_status_chart: ["Request status", "حالة الطلبات", "وضعیت درخواست‌ها"],
  orders_by_department: ["Orders by department", "الطلبات حسب القسم", "سفارش‌های هر بخش"],
  chart_days: ["days", "أيام", "روز"],
  added_toast: ["Added to your order", "أضيف إلى طلبك", "به سفارش اضافه شد"],
  rates: ["Currency", "العملة", "نرخ ارز"],
  rates_sub: ["Prices are set in Iranian toman. Guests see their own currency using these rates.", "الأسعار بالتومان الإيراني. يرى الضيوف عملتهم حسب هذه الأسعار.", "قیمت‌ها به تومان ثبت می‌شوند. مهمان‌ها با این نرخ‌ها قیمت را به پول خودشان می‌بینند."],
  rate_usd: ["Toman per 1 US dollar", "تومان لكل دولار أمريكي", "هر دلار آمریکا چند تومان"],
  alert_sec: ["Seconds before manager is alerted about an untouched request", "عدد الثواني قبل تنبيه المدير بطلب لم يُتابع", "چند ثانیه بعد از پیگیری‌نشدن درخواست، به مدیر هشدار داده شود"],
  alerts_tab: ["Order response deadlines", "مهلة الاستجابة للطلبات", "مهلت رسیدگی به سفارش‌ها"],
  seconds: ["seconds", "ثانية", "ثانیه"],
  contents: ["Contents", "المكونات", "محتویات"],
  allergens: ["Allergens", "مسببات الحساسية", "حساسیت‌زا"],
  kcal: ["kcal", "سعرة", "کالری"],
  minutes: ["min", "دقيقة", "دقیقه"],
  edit_details: ["Edit item & details", "تعديل العنصر والتفاصيل", "ویرایش آیتم و جزئیات"],
  short_desc: ["Short description (on card)", "وصف قصير", "توضیح کوتاه (روی کارت)"],
  full_desc: ["Full description", "الوصف الكامل", "توضیح کامل"],
  late_alert: ["Unattended requests", "طلبات غير متابَعة", "درخواست پیگیری‌نشده"],
  late_sub: ["These requests have not been picked up by their department yet.", "لم يبدأ القسم المعني بهذه الطلبات بعد.", "این درخواست‌ها هنوز توسط بخش مربوطه پیگیری نشده‌اند."],
  rate_sar: ["Toman per 1 Saudi riyal", "تومان لكل ريال سعودي", "هر ریال عربستان چند تومان"],
  save: ["Save", "حفظ", "ذخیره"],
  example: ["Example", "مثال", "نمونه"],
  price_toman: ["Price (toman)", "السعر (تومان)", "قیمت (تومان)"],
  new_order_alert: ["New order!", "طلب جديد!", "سفارش جدید!"],
  start_preparing: ["Start preparing", "ابدأ التحضير", "شروع آماده‌سازی"],
  later: ["Later", "لاحقًا", "بعداً"],
  waiting_n: ["waiting", "بالانتظار", "در انتظار"],
  all_depts: ["All departments", "كل الأقسام", "همه بخش‌ها"],
  view_orders: ["View orders", "عرض الطلبات", "دیدن سفارش‌ها"],
} satisfies Record<string, [string, string, string]>;

export type TKey = keyof typeof D;
export const PERSIAN_INTERFACE = Object.fromEntries(Object.entries(D).map(([k, v]) => [k, v[2]]));
const idx: Record<CoreLang, number> = { en: 0, ar: 1, fa: 2 };
const loaders = import.meta.glob<{ default: Partial<Record<TKey, string>> }>("../locales/*.json");
export const hasBundledLocale = (l: string) => l in idx || `../locales/${l}.json` in loaders;
const extra: Partial<Record<Lang, Partial<Record<TKey, string>>>> = {};
const contentLoaders = import.meta.glob<{ default: Record<string, string> }>("../locales/content/*.json");
const contentTranslations: Partial<Record<Lang, Record<string, string>>> = {};
async function loadLang(l: Lang) {
  if (l in idx || extra[l]) return;
  const load = loaders[`../locales/${l}.json`];
  const content = contentLoaders[`../locales/content/${l}.json`];
  const [uiData, contentData] = await Promise.all([load?.(), content?.()]);
  if (contentData) contentTranslations[l] = contentData.default;
  if (uiData) extra[l] = uiData.default;
}
const lookup = (lang: Lang, k: TKey) => k === "sup_bot" ? assistantLabels[lang] || D[k][0] : lang in idx ? D[k][idx[lang as CoreLang]] ?? D[k][0] : extra[lang]?.[k] || D[k][0];

type Ctx = { installBusiness:(b?:Business)=>void; installLocales: (v: Partial<Record<Lang, Record<string, string>>>) => void; lang: Lang; setLang: (l: Lang) => void; t: (k: TKey) => string; tl: (v: L3 | undefined) => string; dir: "ltr" | "rtl" };
const LangCtx = createContext<Ctx | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [business,setBusiness]=useState<Business>(businessOf());
  const installBusiness=useCallback((b?:Business)=>setBusiness(old=>JSON.stringify(old)===JSON.stringify(businessOf(b))?old:businessOf(b)),[]);
  const [menuLocale,setMenuLocale]=useState<{lang:string;words:Record<string,string>}>({lang:"",words:{}});
  const [lang, setLangState] = useState<Lang>("en");
  const recentMenus = useRef(new Map<Lang, { at: number; words: Record<string,string> }>());
  const [locales, setLocales] = useState<Partial<Record<Lang, Record<string, string>>>>({});
  const installLocales = useCallback((value: Partial<Record<Lang, Record<string,string>>>) => setLocales(old => shareSnapshot(old,value)), []);
  const selected = useRef<Lang>("en");
  const apply = useCallback((l: Lang) => {
    selected.current = l;
    const cached = recentMenus.current.get(l);
    const dictionary = l === "fa" ? Promise.resolve({}) : cached && Date.now()-cached.at < 120_000
      ? Promise.resolve(cached.words)
      : apiMenuLocale({data:{lang:l}}).then(words => {
          const cache=recentMenus.current;
          cache.delete(l);
          cache.set(l,{at:Date.now(),words});
          if(cache.size>3)cache.delete(cache.keys().next().value!);
          return words;
        }).catch(() => cached?.words ?? {});
    void Promise.all([loadLang(l), dictionary]).then(([,words]) => {
      if(selected.current!==l)return;
      setMenuLocale({lang:l,words});
      setLangState(l);
    });
  }, []);
  useEffect(() => {
    const s = localStorage.getItem("ely_lang") as Lang | null;
    if (s && LANG_CODES.includes(s)) { apply(s); return; }
    const preferred = [...(navigator.languages ?? []), navigator.language]
      .map(tag => tag?.toLowerCase().split("-")[0])
      .find((code): code is Lang => LANG_CODES.includes(code as Lang));
    apply(preferred ?? "en");
  }, [apply]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl(lang) ? "rtl" : "ltr";
  }, [lang]);
  const setLang = useCallback((l: Lang) => { localStorage.setItem("ely_lang", l); apply(l); }, [apply]);
  const t = useCallback((key: TKey) => {
    const k = key === "room" && business.location !== "room"
      ? (business.location === "table" ? "guest_table" : "guest_counter")
      : key;
    if (k === "hotel_pulse" && business.kind !== "hotel") {
      return ({ fa:"نبض مجموعه", tr:"İşletme özeti", ar:"ملخص النشاط", en:"Business overview" } as Record<string,string>)[lang] || "Overview";
    }
    if (k === "sup_bot") return lookup(lang, k);
    const words = !(lang in idx) && menuLocale.lang === lang ? menuLocale.words : undefined;
    return locales[lang]?.[k] || extra[lang]?.[k] || words?.["@ui/" + k] || words?.[D[k][2]] || lookup(lang, k);
  }, [lang, locales, business, menuLocale]);
  const tl = useCallback((v: L3 | undefined) => (v ? (lang === "fa" || v[lang] !== v.fa ? v[lang] : "") || contentTranslations[lang]?.[v.en] || (menuLocale.lang===lang ? menuLocale.words[v.fa] : "") || v.en || v.fa : ""), [lang,menuLocale]);
  return <LangCtx.Provider value={{ installBusiness,installLocales, lang, setLang, t, tl, dir: isRtl(lang) ? "rtl" : "ltr" }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  const c = useContext(LangCtx);
  if (!c) throw new Error("useLang outside provider");
  return c;
}

/** Server/out-of-provider lookup; non-core languages fall back to English unless already loaded. */
export function tIn(lang: Lang, k: TKey) {
  return lookup(lang, k);
}
