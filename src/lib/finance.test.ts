import {describe,it,expect} from "vitest";
import {paymentTotals,tehranDate,financeSchema,type Payment} from "./finance";
const payment=(cash:number,card:number,kind="payment"):Payment=>({id:"1",shift_id:"s",ticket_id:"t",dept_id:"d",cash,card,kind,reason:"",created_at:"",snapshot:null});
describe("finance rules",()=>{
 it("separates cash and terminal totals and subtracts refunds",()=>{expect(paymentTotals([payment(1000,2000),payment(100,200,"refund")])).toEqual({cash:900,card:1800});});
 it("uses Tehran work dates across UTC midnight",()=>{expect(tehranDate(new Date("2026-11-14T21:00:00Z"))).toBe("2026-11-15");});
 it("rejects negative payment amounts",()=>{expect(financeSchema.safeParse({token:"token",action:"payment",data:{cash:-1,card:0}}).success).toBe(false);});
});