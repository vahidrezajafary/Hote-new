import { describe, expect, it } from "vitest";
import { TR_MARKET } from "./market";
import { formatMoney } from "./money";
import { receiptBlocks, receiptLines } from "./print-render";
import type { Ticket } from "./seed";
describe("Turkish money and receipts",()=>{
 it("formats kurus as lira even for Persian guests",()=>{const result=formatMoney(19999,"fa",{usd:0,sar:0},TR_MARKET);expect(result).toContain("۱۹۹");expect(result).not.toContain("تومان");});
 it("prints Turkish item names, dates and lira totals",()=>{
 const ticket:Ticket={id:"test",code:12,guestId:"g",deptId:"d",items:[{itemId:"i",qty:2,unitPrice:19999,name:{en:"Coffee",fa:"قهوه",ar:"قهوة",tr:"Kahve"}}],presets:[],note:"",status:"new",createdAt:Date.parse("2026-11-22T21:10:00Z"),updatedAt:0,messages:[]};
 const r={ticket,market:TR_MARKET,depts:[],menu:[],kind:"order"};
 expect(receiptLines(r)).toContain("2 × Kahve");
 expect(receiptBlocks(r).some(b=>b.t==="total"&&b.a==="Toplam"&&b.b.includes("399,98"))).toBe(true);
 expect(JSON.stringify(receiptBlocks(r))).not.toContain("تومان");
 });
});
