import {describe,it,expect} from "vitest";
import {FOOD_CATALOG,templatePrice,templateToItem} from "./food-library";
import {IR_MARKET,TR_MARKET,formatBaseMoney} from "./market";
import {makeSeed,TOMAN} from "./seed";
import prices from "./sample-prices-tr.json";
import {menuItemSchema} from "./menu-rules";
describe("country-specific sample prices",()=>{
 it("covers every cuisine and outlet in Turkey while preserving Iranian prices",()=>{
  for(const f of FOOD_CATALOG){
   expect(templatePrice(f,IR_MARKET)).toBe(f.price);
   const price=templatePrice(f,TR_MARKET);expect(Number.isSafeInteger(price)).toBe(true);expect(price).toBeGreaterThan(0);
   const m=menuItemSchema.parse(templateToItem(f,"d-rest","sample",undefined,TR_MARKET));expect(m.price).toBe(price);expect(m.priceReviewRequired).toBe(false);expect(m.priceIsSample).toBe(true);expect(m.active).toBe(false);
  }
 });
 it("stores lira in kurus and keeps cuisine independent from installation country",()=>{
  const adana=FOOD_CATALOG.find(f=>f.id==="tr-01-01")!;
  expect(templatePrice(adana,TR_MARKET)).toBe(48000);
  expect(formatBaseMoney(48000,"tr",TR_MARKET)).toContain("480,00");
  expect(templatePrice(adana,IR_MARKET)).toBe(590000);
 });
 it("covers all existing base hotel food and service items",()=>{
  for(const m of makeSeed().menu){expect((prices.seed as Record<string,number>)[m.id]).toBeGreaterThanOrEqual(0);expect(TOMAN[m.id]).toBe(m.price);}
 });
});
