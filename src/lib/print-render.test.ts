import { describe, it, expect } from "vitest";
import { receiptLines } from "./print-render";
import type { Ticket } from "./seed";

const ticket: Ticket = { id: "abcdef12-0000-4000-8000-000000000000", code: 1, guestId: "g", deptId: "d1", items: [{ itemId: "m1", qty: 2, name: { en: "Kebab", ar: "كباب", fa: "کباب" } }], presets: [], note: "بدون پیاز", status: "new", createdAt: 0, updatedAt: 0, messages: [] };
describe("receipt", () => {
  it("prints department, room, quantity and note", () => {
    const lines = receiptLines({ ticket, depts: [{ id: "d1", kind: "restaurant", name: { en: "R", ar: "R", fa: "رستوران" } }], menu: [], room: "204", kind: "order" });
    expect(lines).toContain("رستوران");
    expect(lines).toContain("اتاق: 204");
    expect(lines).toContain("2 × کباب");
    expect(lines).toContain("توضیحات: بدون پیاز");
    expect(lines).not.toContain("** چاپ مجدد **");
  });
  it("marks reprints", () => {
    expect(receiptLines({ ticket, depts: [], menu: [], kind: "reprint" })).toContain("** چاپ مجدد **");
  });
});
import { receiptBlocks } from "./print-render";
describe("slip", () => {
  it("uses hotel info and snapshot prices for the total", () => {
    const t = { ...ticket, items: [{ itemId: "m1", qty: 2, unitPrice: 150000, name: { en: "K", ar: "K", fa: "کباب" } }] };
    const b = receiptBlocks({ ticket: t, depts: [], menu: [], kind: "order", hotel: { hotelName: "هتل تست", phone: "0311" } });
    expect(b[0]).toEqual({ t: "title", a: "هتل تست" });
    expect(b).toContainEqual({ t: "total", a: "جمع کل", b: `${(300000).toLocaleString("fa-IR")} تومان` });
    expect(b).toContainEqual({ t: "small", a: "تلفن: 0311" });
  });
});

it("keeps the service location and guest snapshot when an account changes later",()=>{
 const snap={...ticket,businessSnapshot:{kind:"restaurant",location:"table",modules:["restaurant"]} as const,serviceLocation:"12",guestNameSnapshot:"Original guest"};
 const r={ticket:snap as unknown as Ticket,depts:[],menu:[],room:"999",guestName:"Changed guest",kind:"reprint"};
 const lines=receiptLines(r);expect(lines).toContain("میز: 12");expect(lines.join(" ")).not.toContain("999");expect(lines.join(" ")).not.toContain("Changed guest");
 expect(receiptBlocks(r)).toContainEqual({t:"kv",a:"میز",b:"12"});
});

it("prints the selected delivery location independently of the guest room",()=>{
 const r={ticket:{...ticket,serviceLocation:"201",delivery:{location:"other" as const,room:"302"}},depts:[],menu:[],kind:"order"};
 expect(receiptLines(r)).toContain("محل تحویل: اتاق دیگر · 302");
 expect(receiptBlocks(r)).toContainEqual({t:"kv",a:"محل تحویل",b:"اتاق دیگر · 302"});
});
