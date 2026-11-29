import type { DB, Message, Status, Ticket } from "./seed";
import type { Lang } from "./i18n";
import { uid } from "./store";

export function newTicket(d: DB, t: Omit<Ticket, "id" | "code" | "status" | "createdAt" | "updatedAt" | "messages">): DB {
  const now = Date.now();
  const seq = d.seq + 1;
  return { ...d, seq, tickets: [{ ...t, id: uid(), code: seq, status: "new", createdAt: now, updatedAt: now, messages: [] }, ...d.tickets] };
}
export function setStatus(d: DB, id: string, status: Status): DB {
  return { ...d, tickets: d.tickets.map((t) => (t.id === id ? { ...t, status, updatedAt: Date.now() } : t)) };
}
export function addMessage(d: DB, id: string, m: { from: string; text: string; lang: Lang; preset?: string | undefined }): DB {
  const msg: Message = { ...m, id: uid(), at: Date.now() };
  return { ...d, tickets: d.tickets.map((t) => (t.id === id ? { ...t, messages: [...t.messages, msg], updatedAt: Date.now() } : t)) };
}
export function ticketTotal(d: DB, t: Ticket) {
  return t.items.reduce((s, i) => s + (i.unitPrice ?? d.menu.find((m) => m.id === i.itemId)?.price ?? 0) * i.qty, 0);
}
export function timeAgo(ts: number, lang: Lang) {
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const s = Math.round((ts - Date.now()) / 1000);
  if (Math.abs(s) < 60) return rtf.format(s, "second");
  if (Math.abs(s) < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (Math.abs(s) < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
}
