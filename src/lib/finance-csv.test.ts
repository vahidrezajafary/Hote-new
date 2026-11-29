import { describe, expect, it } from "vitest";
import { financeCsv } from "./finance-csv";
describe("financial CSV", () => {
  it("keeps refunds numeric for spreadsheet totals", () => {
    expect(financeCsv([[100, 20.25], [-50, -10.25]])).toBe("\ufeff100,20.25\r\n-50,-10.25");
  });
  it("escapes user formulas, quotes and separators without damaging Unicode", () => {
    expect(financeCsv([[" =SUM(A1)", '-12', 'Çay, "چای"']])).toBe('\ufeff"\' =SUM(A1)","\'-12","Çay, ""چای"""');
  });
  it("rejects nonfinite financial values", () => {
    expect(() => financeCsv([[NaN]])).toThrow("Invalid financial amount");
  });
});
