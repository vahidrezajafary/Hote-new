import {describe,it,expect} from "vitest";
import {DETAILS,menuDetails} from "./details";
import {hotelKnowledge} from "./hotel-knowledge";
import {menuItemSchema} from "./menu-rules";
import {makeSeed} from "./seed";
describe("retired menu metadata",()=>{
 it("does not expose legacy allergen/calorie values to guests or the assistant",()=>{
  const db=makeSeed(),item=db.menu[0]!;
  const details={about:item.desc,contents:item.desc,mins:15,allergens:{en:"None",ar:"",fa:"ندارد"},kcal:500};
  item.details=details;
  expect(menuDetails(details)).toEqual({about:item.desc,contents:item.desc,mins:15});
  const knowledge=hotelKnowledge(db).menu.find(m=>m.id===item.id)!;
  expect(knowledge.details).not.toHaveProperty("allergens");expect(knowledge.details).not.toHaveProperty("kcal");
  const saved=menuItemSchema.parse({...item,details});
  expect(saved.details).not.toHaveProperty("allergens");expect(saved.details).not.toHaveProperty("kcal");expect(saved.details?.mins).toBe(15);
 });
 it("retains preparation time in seed content without retired fields",()=>{
  expect(DETAILS["m9"]?.mins).toBe(25);
  for(const details of Object.values(DETAILS)){expect(details).not.toHaveProperty("allergens");expect(details).not.toHaveProperty("kcal");}
 });
});
