import { describe, expect, it } from "vitest";
import { normalizeMoneyEntry } from "./MoneyInput";
describe("localized amount entry", () => {
  it.each([['199,99','199.99'],['1.234,56','1234.56'],['1,234.56','1234.56'],['1,234','1234'],['۱۹۹٫۹۹','199.99'],['1,','1.']])("normalizes %s without changing its amount", (raw, expected) => {
    expect(normalizeMoneyEntry(raw,true)).toBe(expected);
  });
  it("rejects multiple decimal points and fractional toman", () => {
    expect(normalizeMoneyEntry('19.9.9',true)).toBeNull();
    expect(normalizeMoneyEntry('199.99',false)).toBeNull();
    expect(normalizeMoneyEntry('۱۲۳٬۰۰۰',false)).toBe('123000');
  });
});
