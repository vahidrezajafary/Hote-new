import {describe,it,expect} from "vitest";
import {financeView,paymentAttempt} from "./finance-view";
import type {FinanceData,Payment,Shift} from "./finance";
import type {Ticket} from "./seed";
const order=(id:string):Ticket=>({id,deptId:"d",guestId:"g",code:1,items:[{itemId:"food",qty:2,unitPrice:19999}],status:"done",presets:[],note:"",messages:[],createdAt:0,updatedAt:0,pricingVersion:1});
const pay=(id:string,kind:string,cash:number):Payment=>({id,ticket_id:"old",shift_id:"s",dept_id:"d",cash,card:0,kind,reason:"",created_at:"",snapshot:null});
const shift={id:"s",dept_id:"d",work_date:"2026-11-22",opening_cash:100,opening_card:200} as Shift;
describe("financial reporting",()=>{
 it("keeps old unpaid orders and counts instalments once",()=>{const data:FinanceData={shifts:[shift],orders:[...Array.from({length:1500},(_,i)=>order(String(i))),order("old")],payments:[pay("1","payment",10000),pay("2","payment",10000)],reports:[]};const view=financeView(data,"d","");expect(view.orders).toHaveLength(1501);expect(view.balance(order("old"))).toBe(19998);expect(view.items[0]?.qty).toBe(2);expect(view.expected(shift)).toEqual({cash:20100,card:200});});
 it("excludes full refunds without inventing item quantities for partial refunds",()=>{const data:FinanceData={shifts:[shift],orders:[order("old")],payments:[pay("1","payment",39998),pay("2","refund",19999)],reports:[]};expect(financeView(data,"d","").items[0]?.qty).toBe(2);data.payments.push(pay("3","refund",19999));expect(financeView(data,"d","").items).toHaveLength(0);expect(financeView(data,"d","").balance(order("old"))).toBe(39998);});
 it("separates date-filtered receipts from all-history balance",()=>{const view=financeView({shifts:[shift],orders:[order("old")],payments:[pay("1","payment",10000)],reports:[]},"d","2026-11-21");expect(view.payments).toHaveLength(0);expect(view.balance(order("old"))).toBe(29998);});
 it("reuses payment ID on retry but changes it for a different payload",()=>{const a=paymentAttempt(null,{cash:5});expect(paymentAttempt(a,{cash:5}).id).toBe(a.id);expect(paymentAttempt(a,{cash:6}).id).not.toBe(a.id);});
});
