import {deliveryLabel,deliveryText} from "./delivery";
import {locationLabel} from "./business";
import { marketOf, marketRules, type Market } from "./market";
import { formatBaseMoney } from "./market";
import type { Dept, MenuItem, Ticket } from "./seed";
import { RECEPTION_PRESETS } from "./seed";

// Builds the plain receipt lines a print computer prints (Persian, for staff).
export type ReceiptInput = { market?: Market; ticket: Ticket; hotelName?: string | undefined; depts: Dept[]; menu: MenuItem[]; guestName?: string | null | undefined; room?: string | null | undefined; kind: string };
export function receiptLines(r: ReceiptInput): string[] {
  r={...r,room:r.ticket.serviceLocation??r.room,guestName:r.ticket.guestNameSnapshot??r.guestName};
  const market = marketOf(r.market), lang = market.staffLanguage;
  const fa = (n: number) => new Intl.NumberFormat(lang).format(n);
  const words = lang === "tr" ? {order:"Sipariş",time:"Saat",date:"Tarih",room:"Oda",guest:"Misafir",pickup:"Teslim",by:"Oluşturan",count:"Adet",total:"Toplam",note:"Misafir notu",phone:"Telefon",thanks:"Teşekkür ederiz",reprint:"YENİDEN YAZDIR"} : lang === "en" ? {order:"Order",time:"Time",date:"Date",room:"Room",guest:"Guest",pickup:"Delivery",by:"Created by",count:"Items",total:"Total",note:"Guest note",phone:"Phone",thanks:"Thank you",reprint:"REPRINT"} : {order:"سفارش",time:"ساعت",date:"تاریخ",room:"اتاق",guest:"مهمان",pickup:"تحویل",by:"ثبت توسط",count:"تعداد اقلام",total:"جمع کل",note:"توضیحات مهمان",phone:"تلفن",thanks:"با سپاس از انتخاب شما",reprint:"چاپ مجدد"};
  words.room=locationLabel(r.ticket.businessSnapshot,lang);
  const t = r.ticket;
  const dept = r.depts.find(d => d.id === t.deptId);
  const time = new Intl.DateTimeFormat(lang, { calendar: market.calendar, timeZone: marketRules(market).timeZone, dateStyle: "short", timeStyle: "short" }).format(new Date(t.createdAt));
  const lines: string[] = [];
  if (r.hotelName) lines.push(r.hotelName);
  lines.push(dept?.name[lang] ?? dept?.name.en ?? t.deptId);
  if (r.kind === "reprint") lines.push(`** ${words.reprint} **`);
  lines.push("----------------");
  lines.push(`${words.order}: ${t.id.slice(0, 8).toUpperCase()}`);
  lines.push(`${lang === "fa" ? "زمان" : words.time}: ${time}`);
  if (r.room) lines.push(`${words.room}: ${r.room}`);
  if (r.guestName) lines.push(`${words.guest}: ${r.guestName}`);
  if (t.delivery) lines.push(deliveryLabel(lang)+": "+deliveryText(t,lang));
  if (t.pickup) lines.push(`${words.pickup}: ${t.pickup}`);
  lines.push("----------------");
  for (const i of t.items) {
    const name = i.name?.[lang] ?? i.name?.en ?? r.menu.find(m => m.id === i.itemId)?.name[lang] ?? i.itemId;
    lines.push(`${i.qty} × ${name}`);
  }
  for (const p of t.presets) lines.push(`• ${RECEPTION_PRESETS[p]?.[lang] ?? p}`);
  const note = t.noteTarget === lang && t.noteTranslated ? t.noteTranslated : t.note;
  if (note) { lines.push("----------------"); lines.push(`${lang === "fa" ? "توضیحات" : words.note}: ${note}`); }
  return lines;
}
export const testLines = (printer: string, lang = "fa") => lang === "tr" ? ["Test baskısı", printer, "----------------", "Bu fişi görüyorsanız yazıcı bağlantısı çalışıyor.", new Date().toISOString()] : ["چاپ آزمایشی", printer, "----------------", "اگر این برگه را می‌بینید، پرینتر درست وصل است.", new Date().toISOString()];

// Structured receipt for newer print agents (laid out as a proper slip); `lines` stays for old agents.
export type Block =
  | { t: "title" | "sub" | "small" | "banner" | "big"; a: string }
  | { t: "rule" | "dash" }
  | { t: "kv" | "item" | "total"; a: string; b: string; c?: string };
const fa = (n: number) => n.toLocaleString("fa-IR");
export type HotelInfo = { hotelName?: string | undefined; tagline?: string | undefined; phone?: string | undefined; address?: string | undefined; footer?: string | undefined };
export function receiptBlocks(r: ReceiptInput & { hotel?: HotelInfo }): Block[] {
  r={...r,room:r.ticket.serviceLocation??r.room,guestName:r.ticket.guestNameSnapshot??r.guestName};
  const market = marketOf(r.market), lang = market.staffLanguage;
  const fa = (n: number) => new Intl.NumberFormat(lang).format(n);
  const words = lang === "tr" ? {order:"Sipariş",time:"Saat",date:"Tarih",room:"Oda",guest:"Misafir",pickup:"Teslim",by:"Oluşturan",count:"Adet",total:"Toplam",note:"Misafir notu",phone:"Telefon",thanks:"Teşekkür ederiz",reprint:"YENİDEN YAZDIR"} : lang === "en" ? {order:"Order",time:"Time",date:"Date",room:"Room",guest:"Guest",pickup:"Delivery",by:"Created by",count:"Items",total:"Total",note:"Guest note",phone:"Phone",thanks:"Thank you",reprint:"REPRINT"} : {order:"سفارش",time:"ساعت",date:"تاریخ",room:"اتاق",guest:"مهمان",pickup:"تحویل",by:"ثبت توسط",count:"تعداد اقلام",total:"جمع کل",note:"توضیحات مهمان",phone:"تلفن",thanks:"با سپاس از انتخاب شما",reprint:"چاپ مجدد"};
  words.room=locationLabel(r.ticket.businessSnapshot,lang);
  const t = r.ticket, h = r.hotel ?? {};
  const dept = r.depts.find(d => d.id === t.deptId);
  const d = new Date(t.createdAt);
  const date = new Intl.DateTimeFormat(lang, { calendar: market.calendar, timeZone: marketRules(market).timeZone, dateStyle: "medium" }).format(d);
  const time = new Intl.DateTimeFormat(lang, { calendar: market.calendar, timeZone: marketRules(market).timeZone, timeStyle: "short" }).format(d);
  const b: Block[] = [];
  const name = h.hotelName || r.hotelName;
  if (name) b.push({ t: "title", a: name });
  if (h.tagline) b.push({ t: "small", a: h.tagline });
  b.push({ t: "rule" });
  b.push({ t: "banner", a: dept?.name[lang] ?? dept?.name.en ?? t.deptId });
  if (r.kind === "reprint") b.push({ t: "sub", a: `— ${words.reprint} —` });
  b.push({ t: "big", a: `${words.order} #${fa(t.code)}` });
  b.push({ t: "kv", a: words.date, b: date });
  b.push({ t: "kv", a: words.time, b: time });
  if (r.room) b.push({ t: "kv", a: words.room, b: r.room });
  if (r.guestName) b.push({ t: "kv", a: words.guest, b: r.guestName });
  if (t.delivery) b.push({t:"kv",a:deliveryLabel(lang),b:deliveryText(t,lang)});
  if (t.pickup) b.push({ t: "kv", a: words.pickup, b: t.pickup });
  if (t.createdBy && t.createdBy.role !== "guest") b.push({ t: "kv", a: words.by, b: t.createdBy.name });
  b.push({ t: "rule" });
  let sum = 0, count = 0;
  for (const i of t.items) {
    const nm = i.name?.[lang] ?? i.name?.en ?? r.menu.find(m => m.id === i.itemId)?.name[lang] ?? i.itemId;
    const price = (i.unitPrice ?? r.menu.find(m => m.id === i.itemId)?.price ?? 0) * i.qty;
    sum += price; count += i.qty;
    b.push({ t: "item", a: nm, b: price ? new Intl.NumberFormat(lang,{minimumFractionDigits:marketRules(market).scale,maximumFractionDigits:marketRules(market).scale}).format(price/10**marketRules(market).scale) : "", c: fa(i.qty) });
  }
  for (const p of t.presets) b.push({ t: "item", a: RECEPTION_PRESETS[p]?.[lang] ?? p, b: "", c: "•" });
  const note = t.noteTarget === lang && t.noteTranslated ? t.noteTranslated : t.note;
  if (t.items.length) { b.push({ t: "dash" }); b.push({ t: "kv", a: words.count, b: fa(count) }); if (sum) b.push({ t: "total", a: words.total, b: formatBaseMoney(sum,lang,market) }); }
  if (note) { b.push({ t: "rule" }); b.push({ t: "sub", a: words.note }); b.push({ t: "small", a: note }); }
  b.push({ t: "rule" });
  if (h.phone) b.push({ t: "small", a: `${words.phone}: ${h.phone}` });
  if (h.address) b.push({ t: "small", a: h.address });
  b.push({ t: "small", a: h.footer || words.thanks });
  return b;
}
export const testBlocks = (printer: string, hotel?: string, lang = "fa"): Block[] => [...(hotel ? [{ t: "title" as const, a: hotel }] : []), { t: "rule" }, { t: "banner", a: lang === "tr" ? "Test baskısı" : "چاپ آزمایشی" }, { t: "kv", a: lang === "tr" ? "Yazıcı" : "پرینتر", b: printer }, { t: "small", a: lang === "tr" ? "Bu fişi görüyorsanız yazıcı bağlantısı çalışıyor." : "اگر این برگه را می‌بینید، پرینتر درست وصل است." }, { t: "rule" }];
