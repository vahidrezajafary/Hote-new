import {describe,it,expect} from "vitest";
import {PERSIAN_INTERFACE} from "./i18n";
import tr from "../locales/tr.json";
import {adminText,adminTemplate} from "./admin-text";
describe("Turkish interface",()=>{
 it("covers every shared interface key",()=>{expect(Object.keys(PERSIAN_INTERFACE).filter(k=>!(tr as Record<string,string>)[k])).toEqual([]);});
 it("preserves Persian while translating Turkish actions and templates",()=>{expect(adminText("fa","مدیریت دسته‌ها")).toBe("مدیریت دسته‌ها");expect(adminText("tr","مدیریت دسته‌ها")).toBe("Kategorileri yönet");expect(adminTemplate("tr","نوع منو: {0}","کافه")).toBe("Menü türü: Kafe");});
});
