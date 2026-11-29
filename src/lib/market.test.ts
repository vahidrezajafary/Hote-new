import { describe, it, expect } from "vitest";
import { IR_MARKET, TR_MARKET, marketRules, parseMoneyInput, moneyInputValue, hotelWorkDate } from "./market";
describe("installation monetary and time contracts", () => {
 it("preserves legacy toman amounts", () => { expect(marketRules().currency).toBe("IRT"); expect(parseMoneyInput("۵۸۰۰۰۰")).toBe(580000); });
 it("stores lira exactly in kurus", () => { expect(parseMoneyInput("۱۹۹٫۹۹", TR_MARKET)).toBe(19999); expect(moneyInputValue(19999,TR_MARKET)).toBe("199.99"); expect(parseMoneyInput("0.29",TR_MARKET)).toBe(29); });
 it("rejects ambiguous or overprecise amounts instead of silently changing them", () => { for(const s of ["1,25","-1","1e3","0.001","Infinity"]) expect(()=>parseMoneyInput(s,TR_MARKET)).toThrow(); expect(()=>parseMoneyInput("1.5",IR_MARKET)).toThrow(); });
 it("uses each hotel's midnight", () => {const at=new Date("2026-11-22T20:45:00Z");expect(hotelWorkDate(at,IR_MARKET)).toBe("2026-11-23");expect(hotelWorkDate(at,TR_MARKET)).toBe("2026-11-22");});
 it("attributes after-midnight shifts to previous business date before cutoff", () => { expect(hotelWorkDate(new Date("2026-11-22T23:30:00Z"),{...TR_MARKET,dayCutoffMinutes:240})).toBe("2026-11-22"); });
});
