import { describe, expect, it } from "vitest";
import { stayBill } from "./stay-billing";
import { TR_MARKET } from "./market";

const stay = {arrival:"2026-11-25",departure:"2026-11-30",nightly_rate:10000,paid_amount:50000,
  checked_in_at:"2026-11-25T12:00:00Z",checked_out_at:"2026-11-27T08:00:00Z",status:"checked_out" as const};
describe("actual stay settlement",()=>{
  it("refunds three unused nights of a five-night prepaid reservation",()=>{
    expect(stayBill(stay,TR_MARKET)).toMatchObject({actual:true,nights:2,total:20000,due:0,refund:30000});
  });
  it("uses hotel local dates, not UTC or rounded 24-hour periods",()=>{
    expect(stayBill({...stay,checked_in_at:"2026-11-25T22:00:00Z",checked_out_at:"2026-11-26T22:00:00Z"},TR_MARKET).nights).toBe(1);
  });
  it("charges additional actual nights on late checkout and shows unpaid balance",()=>{
    expect(stayBill({...stay,checked_out_at:"2026-12-01T08:00:00Z"},TR_MARKET)).toMatchObject({nights:6,total:60000,due:10000,refund:0});
  });
  it("does not charge an overnight stay for same-day departure",()=>{
    expect(stayBill({...stay,checked_out_at:"2026-11-25T16:00:00Z"},TR_MARKET)).toMatchObject({nights:0,total:0,refund:50000});
  });
  it("keeps active stays estimated until actual checkout",()=>{
    expect(stayBill({...stay,status:"checked_in",checked_out_at:null},TR_MARKET)).toMatchObject({actual:false,nights:5,total:50000,refund:0});
  });
  it("does not invent a refund for a stay with no nightly rate",()=>{
    expect(stayBill({...stay,nightly_rate:null},TR_MARKET)).toMatchObject({total:null,due:null,refund:null});
  });
  it("recalculates settled stays after editing rate/payment without reverting to booked dates",()=>{
    expect(stayBill({...stay,nightly_rate:15000,paid_amount:10000},TR_MARKET)).toMatchObject({nights:2,total:30000,due:20000,refund:0});
  });
});
