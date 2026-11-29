import {describe,it,expect} from "vitest";
import {salesReport,handoverCandidates} from "./finance-report";
import {TR_MARKET} from "./market";
import type {FinanceData,Shift} from "./finance";
import type {Ticket} from "./seed";
const order=(id:string,deptId="restaurant",items:Ticket["items"]=[{itemId:"same",qty:2,unitPrice:15000}]):Ticket=>({id,deptId,items,guestId:"g",code:1001,pricingVersion:1,status:"done",presets:[],note:"",messages:[],createdAt:Date.parse("2026-11-23T00:30:00Z"),updatedAt:0});
const data=(orders:Ticket[]):FinanceData=>({orders,shifts:[],payments:[],reports:[]});
describe("goods and services fulfilment report",()=>{
 it("includes unpaid and free services in all departments without merging shared item IDs",()=>{
  const rows=salesReport(data([order("a"),order("b","laundry",[{itemId:"same",qty:3,unitPrice:0}]),order("c","reception",[])]),"all","");
  expect(rows.map(r=>[r.deptId,r.qty,r.amount,r.request])).toEqual([["restaurant",2,30000,false],["laundry",3,0,false],["reception",1,0,true]]);
 });
 it("counts fulfilment once regardless of instalments and monetary refunds",()=>{
  const d=data([order("a")]);d.payments=[{ticket_id:"a",kind:"payment",cash:10000},{ticket_id:"a",kind:"payment",cash:20000},{ticket_id:"a",kind:"refund",cash:30000}] as FinanceData["payments"];
  expect(salesReport(d,"all","")[0]).toMatchObject({qty:2,orders:1,amount:30000});
 });
 it("uses hotel business day and department filters and excludes unfulfilled orders",()=>{
  const d=data([order("a"),order("b","laundry"),{...order("c"),status:"new"}]);
  const m={...TR_MARKET,dayCutoffMinutes:240};
  expect(salesReport(d,"restaurant","2026-11-22",m)).toHaveLength(1);
  expect(salesReport(d,"all","2026-11-23",m)).toHaveLength(0);
 });
 it("marks missing historical prices instead of treating them as zero",()=>{
  const rows=salesReport(data([order("a","laundry",[{itemId:"old",qty:1}])]),"all","");
  expect(rows[0]).toMatchObject({unknown:true,qty:1});
 });
});
describe("cash handover eligibility",()=>{
 it("offers only closed, unclaimed shifts in the same department",()=>{
  const shifts=[{id:"used",dept_id:"d",status:"approved",counted_cash:100},{id:"next",dept_id:"d",status:"pending",counted_cash:0,received_from:"used"},{id:"other",dept_id:"x",status:"approved",counted_cash:1},{id:"fix",dept_id:"d",status:"returned",counted_cash:2},{id:"open",dept_id:"d",status:"open",counted_cash:null}] as Shift[];
  expect(handoverCandidates(shifts,"d").map(s=>s.id)).toEqual(["next"]);
 });
});
