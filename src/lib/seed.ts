import housekeepingDefaults from "./housekeeping-defaults.json";
import type { ItemDetails } from "./details";
import type { L3, Lang } from "./i18n";
import { DEFAULT_ASSISTANT, type AssistantSettings } from "./assistant-settings";
import kebab from "@/assets/food-kebab.jpg";
import salmon from "@/assets/food-salmon.jpg";
import risotto from "@/assets/food-risotto.jpg";
import burger from "@/assets/food-burger.jpg";
import salad from "@/assets/food-salad.jpg";
import pasta from "@/assets/food-pasta.jpg";
import soup from "@/assets/food-soup.jpg";
import cake from "@/assets/food-cake.jpg";
import joojeh from "@/assets/food-joojeh.jpg";
import ghormeh from "@/assets/food-ghormeh.jpg";
import fesenjan from "@/assets/food-fesenjan.jpg";
import dizi from "@/assets/food-dizi.jpg";
import dEspresso from "@/assets/drink-espresso.jpg";
import dCappuccino from "@/assets/drink-cappuccino.jpg";
import dLatte from "@/assets/drink-latte.jpg";
import dTea from "@/assets/drink-persian-tea.jpg";
import dChoc from "@/assets/drink-hotchoc.jpg";
import dIcedLatte from "@/assets/drink-iced-latte.jpg";
import dAmericano from "@/assets/drink-iced-americano.jpg";
import dOrange from "@/assets/drink-orange.jpg";
import dLemon from "@/assets/drink-lemon-mint.jpg";
import dMango from "@/assets/drink-mango.jpg";
import dDoogh from "@/assets/drink-doogh.jpg";
import dSekanjabin from "@/assets/drink-sekanjabin.jpg";
import lBastani from "@/assets/lounge-bastani.jpg";
import lFaloodeh from "@/assets/lounge-faloodeh.jpg";
import lSweets from "@/assets/lounge-sweets.jpg";
import lPomegranate from "@/assets/lounge-pomegranate.jpg";
import lSaffron from "@/assets/lounge-saffron-latte.jpg";
import sPool from "@/assets/dept-spa.jpg";
import sHammam from "@/assets/spa-hammam.jpg";
import sSauna from "@/assets/spa-sauna.jpg";
import sJacuzzi from "@/assets/spa-jacuzzi.jpg";
import sMassage from "@/assets/spa-massage.jpg";
import hConf from "@/assets/dept-halls.jpg";
import hSeminar from "@/assets/hall-seminar.jpg";
import hMeeting from "@/assets/hall-meeting.jpg";
import extraRice from "@/assets/food-extra-rice.jpg.asset.json";
import dillRice from "@/assets/food-dill-rice.jpg.asset.json";
import { DETAILS } from "./details";
import laundryWash from "@/assets/laundry-wash-fold.jpg";
import laundryIron from "@/assets/laundry-ironing.jpg";
import laundryDry from "@/assets/laundry-dry-clean.jpg";
import laundryExpress from "@/assets/laundry-express.jpg";
import laundryShoes from "@/assets/laundry-shoe-polish.jpg";
import laundryStains from "@/assets/laundry-stain-removal.jpg";

export type Role = "admin" | "department_manager" | "staff" | "guest";
export type DeptKind = "housekeeping" | "restaurant" | "cafe" | "laundry" | "reception" | "lounge" | "spa" | "halls" | "custom";
export type Dept = { id: string; kind: DeptKind; name: L3; active?: boolean; moduleEnabled?: boolean; configuredActive?: boolean; menuGroups?: string[] };
/** Departments are visible to guests unless an administrator switched them off. */
export const deptActive = (d: Pick<Dept, "active"> | undefined) => Boolean(d) && d?.active !== false;
export type User = { managedStay?: boolean; id: string; username: string; password: string; name: string; role: Role; active?: boolean; mustChangePassword?: boolean; deptId?: string | undefined; room?: string | undefined; lang: Lang };
export type MenuItem = { priceIsSample?: boolean | undefined; priceReviewRequired?: boolean | undefined; active?: boolean | undefined; removed?: boolean | undefined; menuGroup?: string | undefined; cuisines?: string[] | undefined; libraryId?: string | undefined; sample?: boolean | undefined; id: string; deptId: string; cat?: "hot" | "cold" | "food" | "service"; name: L3; desc: L3; price: number; image?: string | undefined; imagePath?: string | undefined; imageRemoved?: boolean | undefined; details?: ItemDetails | undefined };
export type Status = "new" | "progress" | "done" | "cancelled";
export type Message = { id: string; from: string; text: string; lang: Lang; preset?: string | undefined; at: number };
export type Ticket = { delivery?:{location:"room"|"lobby"|"pool"|"restaurant"|"other";room?:string|undefined}|undefined; serviceLocation?: string; guestNameSnapshot?: string; businessSnapshot?: import("./business").Business; createdBy?: { id: string; name: string; role: Role }; id: string; code: number; guestId: string; guestLang?: Lang; deptId: string; items: { itemId: string; qty: number; unitPrice?: number; name?: L3 }[]; presets: string[]; note: string; noteTranslated?: string; noteTarget?: Lang; pickup?: string | undefined; status: Status; createdAt: number; updatedAt: number; messages: Message[]; pricingVersion?: number };
export type Rates = { updatedAt?: string | undefined; usd: number; sar: number; fx?: Record<string, number>; langCurrency?: Record<string, string>; alert?: number; alerts?: Record<string, number> }; // alerts = per-department seconds // toman per 1 unit; alert = seconds before manager is alerted about an untouched request
export const DEFAULT_RATES: Rates = { usd: 260000, sar: 507, alert: 10 };
export type DB = { business?: import("./business").Business; market?: import("./market").Market; languages?: import("./language-settings").LanguageSettings; depts: Dept[]; users: User[]; menu: MenuItem[]; rates: Rates; assistant?: AssistantSettings; hotel?: import("./hotel-settings").HotelSettings; slides?: import("./hero-slides").HeroSlideText[]; tickets: Ticket[]; seq: number };
/** Menu prices in Iranian toman (base currency). */
export const TOMAN: Record<string, number> = {
  ...Object.fromEntries(housekeepingDefaults.items.map(m=>[m.id,0])),
  m13: 350000, m14: 450000,
  m9: 1450000, m10: 1250000, m11: 1550000, m12: 1350000, m1: 1350000, m2: 2900000, m3: 1900000, m4: 1450000, m5: 950000, m6: 1350000, m7: 450000, m8: 650000,
  c1: 220000, c2: 290000, c3: 310000, c4: 150000, c5: 320000, c6: 340000, c7: 260000, c8: 380000, c9: 290000, c10: 420000, c11: 120000, c12: 220000,
  o1: 450000, o2: 380000, o3: 400000, o4: 350000, o5: 300000, o6: 750000,
  p1: 600000, p2: 700000, p3: 800000, p4: 1500000, p5: 2800000,
  h1: 45000000, h2: 25000000, h3: 9000000,
  l1: 350000, l2: 90000, l3: 280000, l4: 450000, l5: 120000, l6: 200000,
};

const l = (en: string, ar: string, fa: string, tr?: string): L3 => ({ en, ar, fa, ...(tr ? { tr } : {}) });

// Fixed phrases translated in all 3 languages (free text is shown as typed until AI translation is added).
export const RECEPTION_PRESETS: Record<string, L3> = {
  towels: l("Extra towels", "مناشف إضافية", "حوله اضافه", "Ek havlu"),
  cleaning: l("Room cleaning", "تنظيف الغرفة", "نظافت اتاق", "Oda temizliği"),
  taxi: l("Book a taxi", "حجز سيارة أجرة", "رزرو تاکسی", "Taksi çağırın"),
  wakeup: l("Wake-up call", "مكالمة إيقاظ", "تماس بیدارباش", "Uyandırma servisi"),
  extend: l("Extend my stay", "تمديد الإقامة", "تمدید اقامت", "Konaklamamı uzatın"),
  ac: l("AC / heating problem", "مشكلة في التكييف", "مشکل کولر / گرمایش", "Klima / ısıtma sorunu"),
  wifi: l("Wi‑Fi not working", "الواي فاي لا يعمل", "وای‌فای کار نمی‌کند", "Wi-Fi çalışmıyor"),
  pillow: l("Extra pillow / blanket", "وسادة / بطانية إضافية", "بالش / پتوی اضافه", "Ek yastık / battaniye"),
  checkout: l("Late checkout", "تأخير المغادرة", "تسویه دیرتر", "Geç çıkış"),
  water: l("Bottled water", "مياه معبأة", "آب معدنی", "Şişe su"),
};

export const STAFF_REPLIES: Record<string, L3> = {
  received: l("We received your request.", "استلمنا طلبك.", "درخواست شما را دریافت کردیم.", "Talebinizi aldık."),
  on_way: l("It's on the way to your room.", "إنه في الطريق إلى غرفتك.", "در راه اتاق شماست.", "Odanıza getiriliyor."),
  minutes: l("Ready in about 15 minutes.", "جاهز خلال 15 دقيقة تقريبًا.", "حدود ۱۵ دقیقه دیگر آماده است.", "Yaklaşık 15 dakika içinde hazır olacak."),
  sorry: l("Sorry, this item is unavailable.", "عذرًا، هذا غير متوفر.", "متأسفیم، این مورد موجود نیست.", "Üzgünüz, bu ürün mevcut değil."),
  confirm: l("Could you please confirm?", "هل يمكنك التأكيد من فضلك؟", "لطفاً تأیید کنید.", "Lütfen onaylar mısınız?"),
  thanks: l("Thank you, enjoy your stay!", "شكرًا، استمتع بإقامتك!", "ممنون، اقامت خوبی داشته باشید!", "Teşekkürler, iyi konaklamalar!"),
  tech: l("A technician is coming now.", "الفني في الطريق الآن.", "تکنسین همین الان می‌آید.", "Teknisyen yolda."),
};

export const GUEST_REPLIES: Record<string, L3> = {
  thanks: l("Thank you!", "شكرًا!", "ممنون!", "Teşekkür ederim!"),
  when: l("How long will it take?", "كم سيستغرق؟", "چقدر طول می‌کشد؟", "Ne kadar sürer?"),
  ok: l("Okay, confirmed.", "حسنًا، مؤكد.", "باشه، تأیید می‌کنم.", "Tamam, onaylıyorum."),
  cancel: l("Please cancel it.", "يرجى الإلغاء.", "لطفاً لغو کنید.", "Lütfen iptal edin."),
};

export const ALL_PRESETS = { ...RECEPTION_PRESETS, ...Object.fromEntries(Object.entries(STAFF_REPLIES).map(([k, v]) => ["s_" + k, v])), ...Object.fromEntries(Object.entries(GUEST_REPLIES).map(([k, v]) => ["g_" + k, v])) };

export function makeSeed(): DB {
  const depts: Dept[] = [
    housekeepingDefaults.department as Dept,
    { id: "d-rest", kind: "restaurant", name: l("Restaurant", "المطعم", "رستوران") },
    { id: "d-cafe", kind: "cafe", name: l("Café", "المقهى", "کافی‌شاپ") },
    { id: "d-laun", kind: "laundry", name: l("Laundry", "الغسيل", "لاندری") },
    { id: "d-recp", kind: "reception", name: l("Reception", "الاستقبال", "پذیرش") },
    { id: "d-lounge", kind: "lounge", name: l("Lobby lounge", "صالة اللوبي", "لابی لانژ") },
    { id: "d-spa", kind: "spa", name: l("Spa, pool & hammam", "السبا والمسبح والحمام", "استخر، سونا و حمام سنتی") },
    { id: "d-halls", kind: "halls", name: l("Conference & seminar halls", "قاعات المؤتمرات والندوات", "سالن همایش و سمینار") },
  ];
  const users: User[] = [];
  const item = (deptId:string,cat:MenuItem["cat"],id:string,name:L3,desc:L3,price:number,image?:string):MenuItem => ({id,deptId,name,desc,price,...(cat?{cat}:{}),...(image?{image}:{}),...(DETAILS[id]?{details:DETAILS[id]}:{})});
  const f=(id:string,name:L3,desc:L3,price:number,image:string)=>item("d-rest","food",id,name,desc,price,image);
  const c=(id:string,cat:MenuItem["cat"],name:L3,desc:L3,price:number,image:string)=>item("d-cafe",cat,id,name,desc,price,image);
  const lo=(id:string,cat:MenuItem["cat"],name:L3,desc:L3,price:number,image:string)=>item("d-lounge",cat,id,name,desc,price,image);
  const sp=(id:string,name:L3,desc:L3,price:number,image:string)=>item("d-spa","service",id,name,desc,price,image);
  const h=(id:string,name:L3,desc:L3,price:number,image:string)=>item("d-halls","service",id,name,desc,price,image);
  const laundryPhotos: Record<string, string> = { l1: laundryWash, l2: laundryIron, l3: laundryDry, l4: laundryExpress, l5: laundryShoes, l6: laundryStains };
  const s=(id:string,name:L3,desc:L3,price:number)=>item("d-laun","service",id,name,desc,price,laundryPhotos[id]);

  const menu: MenuItem[] = [
    ...housekeepingDefaults.items as MenuItem[],
    f("m9", l("Joojeh Kabab", "جوجة كباب", "جوجه کباب"), l("Saffron chicken, rice, grilled tomato", "دجاج بالزعفران، أرز، طماطم مشوية", "مرغ زعفرانی، برنج، گوجه کبابی"), 15, joojeh),
    f("m10", l("Ghormeh Sabzi", "قورمه سبزي", "قورمه‌سبزی"), l("Herb stew, beans, lamb, rice", "يخنة الأعشاب مع الفاصولياء واللحم", "خورش سبزی، لوبیا، گوشت، برنج"), 14, ghormeh),
    f("m11", l("Fesenjan", "فسنجان", "فسنجان"), l("Walnut & pomegranate stew, chicken", "يخنة الجوز والرمان مع الدجاج", "خورش گردو و انار با مرغ"), 17, fesenjan),
    f("m12", l("Dizi (Abgoosht)", "ديزي (آبكوشت)", "دیزی سنگی"), l("Lamb, chickpeas, sangak bread", "لحم، حمص، خبز سنكك", "گوشت، نخود، نان سنگک"), 13, dizi),
    f("m1", l("Koobideh Kebab", "كباب كوبيده", "کباب کوبیده"), l("Grilled lamb, saffron rice, tomato", "لحم مشوي، أرز بالزعفران، طماطم", "گوشت کبابی، برنج زعفرانی، گوجه"), 18, kebab),
    f("m2", l("Seared Salmon", "سلمون مشوي", "ماهی سالمون"), l("Asparagus, lemon butter", "هليون، زبدة الليمون", "مارچوبه، کره لیمو"), 24, salmon),
    f("m3", l("Truffle Risotto", "ريزوتو الكمأة", "ریزوتو قارچ ترافل"), l("Wild mushrooms, parmesan", "فطر بري، بارميزان", "قارچ وحشی، پارمزان"), 21, risotto),
    f("m4", l("Signature Burger", "برغر خاص", "برگر مخصوص"), l("Beef, cheddar, bacon, fries", "لحم، شيدر، فرايز", "گوشت، چدار، سیب‌زمینی"), 16, burger),
    f("m5", l("Caesar Salad", "سلطة سيزر", "سالاد سزار"), l("Grilled chicken, croutons", "دجاج مشوي، خبز محمص", "مرغ گریل، نان تست"), 12, salad),
    f("m6", l("Chicken Alfredo", "باستا ألفريدو", "پاستا آلفردو"), l("Creamy fettuccine, herbs", "فيتوتشيني بالكريمة", "فتوچینی خامه‌ای"), 17, pasta),
    f("m7", l("Lentil Soup", "شوربة عدس", "سوپ عدس"), l("Lemon, fresh bread", "ليمون، خبز طازج", "لیمو، نان تازه"), 8, soup),
    f("m8", l("Chocolate Lava Cake", "كيك الشوكولاتة الذائبة", "کیک شکلاتی داغ"), l("Vanilla ice cream, gold leaf", "آيس كريم فانيليا", "بستنی وانیلی"), 10, cake),
    { ...f("m13", l("Plain Rice (Extra Portion)", "أرز سادة (حصة إضافية)", "برنج ساده (اضافه)"), l("One portion of plain rice, served separately", "حصة أرز سادة تقدم منفصلة", "یک پرس برنج ساده، به‌صورت جداگانه"), 350000, (import.meta.env["VITE_STANDALONE"] === "true" ? "/media/food-extra-rice.jpg" : extraRice.url)), details: { about: l("A separate portion of rice to accompany your meal. Confirm the exact recipe and dietary requirements with the restaurant.", "حصة أرز منفصلة مع وجبتك. يرجى تأكيد المكونات والاحتياجات الغذائية مع المطعم.", "یک پرس برنج جداگانه برای همراهی با غذا؛ ترکیبات دقیق و نیازهای غذایی را با رستوران بررسی کنید."), contents: l("Rice; other ingredients to be confirmed by the restaurant", "أرز؛ باقي المكونات يؤكدها المطعم", "برنج؛ سایر ترکیبات نیازمند تأیید رستوران") } },
    { ...f("m14", l("Dill Rice (Shevid Polo)", "أرز بالشبت", "شویدپلو"), l("One portion of rice with dill, served separately", "حصة أرز بالشبت تقدم منفصلة", "یک پرس برنج با شوید، به‌صورت جداگانه"), 450000, (import.meta.env["VITE_STANDALONE"] === "true" ? "/media/food-dill-rice.jpg" : dillRice.url)), details: { about: l("Rice with dill, served as a separate portion. Confirm the exact recipe and dietary requirements with the restaurant.", "أرز بالشبت يقدم كحصة منفصلة. يرجى تأكيد المكونات والاحتياجات الغذائية مع المطعم.", "برنج با شوید، به‌صورت یک پرس جداگانه؛ ترکیبات دقیق و نیازهای غذایی را با رستوران بررسی کنید."), contents: l("Rice, dill; other ingredients to be confirmed by the restaurant", "أرز، شبت؛ باقي المكونات يؤكدها المطعم", "برنج، شوید؛ سایر ترکیبات نیازمند تأیید رستوران") } },
    c("c1", "hot", l("Espresso", "إسبريسو", "اسپرسو"), l("Double shot", "جرعة مزدوجة", "دوبل"), 4, dEspresso),
    c("c2", "hot", l("Cappuccino", "كابتشينو", "کاپوچینو"), l("Silky foam", "رغوة ناعمة", "فوم لطیف"), 5, dCappuccino),
    c("c3", "hot", l("Café Latte", "لاتيه", "لاته"), l("Steamed milk", "حليب مبخر", "شیر بخارزده"), 5, dLatte),
    c("c4", "hot", l("Persian Tea", "شاي إيراني", "چای ایرانی"), l("With saffron nabat & dates", "مع نبات الزعفران والتمر", "با نبات زعفرانی و خرما"), 3, dTea),
    c("c5", "hot", l("Hot Chocolate", "شوكولاتة ساخنة", "هات چاکلت"), l("Belgian cocoa", "كاكاو بلجيكي", "کاکائوی بلژیکی"), 5, dChoc),
    c("c6", "cold", l("Iced Latte", "لاتيه مثلج", "آیس لاته"), l("Espresso over ice", "إسبريسو مع ثلج", "اسپرسو با یخ"), 6, dIcedLatte),
    c("c7", "cold", l("Iced Americano", "أمريكانو مثلج", "آیس آمریکانو"), l("Bold & refreshing", "قوي ومنعش", "قوی و خنک"), 5, dAmericano),
    c("c8", "cold", l("Fresh Orange Juice", "عصير برتقال طازج", "آب پرتقال تازه"), l("Squeezed to order", "معصور عند الطلب", "تازه گرفته‌شده"), 6, dOrange),
    c("c9", "cold", l("Lemon Mint", "ليمون بالنعناع", "لیموناد نعنا"), l("Crushed ice", "ثلج مجروش", "یخ خردشده"), 5, dLemon),
    c("c10", "cold", l("Mango Smoothie", "سموذي مانجو", "اسموتی انبه"), l("With yogurt", "مع لبن", "با ماست"), 7, dMango),
    c("c11", "cold", l("Doogh", "دوغ", "دوغ"), l("Yogurt drink with dried mint", "لبن مع نعناع مجفف", "با نعنای خشک"), 3, dDoogh),
    c("c12", "cold", l("Sekanjabin Sharbat", "شراب سكنجبين", "شربت سکنجبین"), l("Mint, vinegar syrup, cucumber", "نعناع، شراب الخل، خيار", "نعنا، سرکه‌انگبین، خیار"), 4, dSekanjabin),
    lo("o1", "hot", l("Persian Tea Service", "طقم الشاي الإيراني", "سرویس چای ایرانی"), l("Samovar tea, nabat, dates", "شاي السماور، نبات، تمر", "چای سماوری، نبات، خرما"), 6, dTea),
    lo("o2", "hot", l("Saffron Latte", "لاتيه الزعفران", "لاته زعفرانی"), l("Espresso, milk, Persian saffron", "إسبريسو، حليب، زعفران", "اسپرسو، شیر، زعفران"), 7, lSaffron),
    lo("o3", "cold", l("Pomegranate Juice", "عصير الرمان", "آب انار"), l("Freshly pressed", "معصور طازجًا", "تازه گرفته‌شده"), 6, lPomegranate),
    lo("o4", "food", l("Bastani Sonnati", "بستني سنتي", "بستنی سنتی"), l("Saffron & pistachio ice cream", "آيس كريم الزعفران والفستق", "بستنی زعفرانی با پسته"), 6, lBastani),
    lo("o5", "food", l("Faloodeh Shirazi", "فالوده شيرازي", "فالوده شیرازی"), l("Rose water, lime", "ماء الورد، ليمون", "گلاب، آب‌لیمو"), 5, lFaloodeh),
    lo("o6", "food", l("Persian Sweets Platter", "طبق الحلويات الإيرانية", "سینی شیرینی ایرانی"), l("Gaz, sohan, baklava", "گز، سوهان، بقلاوة", "گز، سوهان، باقلوا"), 9, lSweets),
    sp("p1", l("Swimming pool", "المسبح", "استخر"), l("1-hour session, towel included", "جلسة ساعة مع منشفة", "سانس یک ساعته، با حوله"), 10, sPool),
    sp("p2", l("Sauna", "الساونا", "سونا"), l("Dry sauna, 45 min", "ساونا جافة، 45 دقيقة", "سونای خشک، ۴۵ دقیقه"), 12, sSauna),
    sp("p3", l("Jacuzzi", "الجاكوزي", "جکوزی"), l("Private, 45 min", "خاص، 45 دقيقة", "خصوصی، ۴۵ دقیقه"), 15, sJacuzzi),
    sp("p4", l("Traditional hammam", "الحمام التقليدي", "حمام سنتی"), l("Scrub & foam, 60 min", "تقشير ورغوة، 60 دقيقة", "کیسه و صابون، ۶۰ دقیقه"), 25, sHammam),
    sp("p5", l("Massage", "التدليك", "ماساژ"), l("Relaxing, 60 min", "استرخاء، 60 دقيقة", "ریلکسی، ۶۰ دقیقه"), 40, sMassage),
    h("h1", l("Conference hall", "قاعة المؤتمرات", "سالن همایش"), l("Up to 200 people, per day", "حتى 200 شخص، لليوم", "تا ۲۰۰ نفر، روزانه"), 900, hConf),
    h("h2", l("Seminar hall", "قاعة الندوات", "سالن سمینار"), l("Up to 80 people, per day", "حتى 80 شخصًا، لليوم", "تا ۸۰ نفر، روزانه"), 450, hSeminar),
    h("h3", l("Meeting room", "غرفة الاجتماعات", "اتاق جلسه"), l("Up to 12 people, per half-day", "حتى 12 شخصًا، نصف يوم", "تا ۱۲ نفر، نیم‌روز"), 150, hMeeting),
    s("l1", l("Wash & fold", "غسيل وطي", "شستشو و تا کردن"), l("Per bag", "لكل كيس", "هر کیسه"), 15),
    s("l2", l("Ironing", "كي", "اتو"), l("Per item", "لكل قطعة", "هر تکه"), 4),
    s("l3", l("Dry cleaning", "تنظيف جاف", "خشک‌شویی"), l("Suits, dresses", "بدلات، فساتين", "کت‌وشلوار، لباس"), 12),
    s("l4", l("Express (3h)", "سريع (3 ساعات)", "فوری (۳ ساعت)"), l("Priority service", "خدمة أولوية", "سرویس با اولویت"), 10),
    s("l5", l("Shoe polish", "تلميع الأحذية", "واکس کفش"), l("Per pair", "لكل زوج", "هر جفت"), 5),
    s("l6", l("Stain removal", "إزالة البقع", "لکه‌بری"), l("Per item", "لكل قطعة", "هر تکه"), 6),
  ];
  return { depts, users, menu: menu.map((m) => ({ ...m, price: m.price === 0 ? 0 : TOMAN[m.id] ?? m.price })), rates: { ...DEFAULT_RATES }, assistant: { languages: [...DEFAULT_ASSISTANT.languages], flags: { ...DEFAULT_ASSISTANT.flags } }, tickets: [], seq: 1000 };
}
