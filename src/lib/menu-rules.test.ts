import { describe, expect, it } from "vitest";
import { defaultCategory, fillLabels, imageExtension, menuItemSchema, IMAGE_LIMIT } from "./menu-rules";
describe("menu management rules", () => {
  it("allows a Turkish-only name without requiring Persian input", () => {
    const name=fillLabels({en:"",ar:"",fa:"",tr:"Türk kahvesi"});
    expect(name).toEqual({en:"Türk kahvesi",ar:"Türk kahvesi",fa:"Türk kahvesi",tr:"Türk kahvesi"});
    expect(menuItemSchema.safeParse({id:"tr-one",deptId:"cafe",cat:"hot",name,desc:{en:"",ar:"",fa:"",tr:"Sade"},price:19999}).success).toBe(true);
  });
  it("allows a Persian-only name with language fallbacks", () => { expect(fillLabels({ en: "", ar: "", fa: "چای" })).toEqual({ en: "چای", ar: "چای", fa: "چای" }); });
  it("defaults spa, halls, reception and laundry to services", () => { for (const kind of ["spa", "halls", "reception", "laundry"] as const) expect(defaultCategory(kind)).toBe("service"); });
  it("defaults cafe to hot drinks and restaurant to food", () => { expect(defaultCategory("cafe")).toBe("hot"); expect(defaultCategory("restaurant")).toBe("food"); });
  it("accepts free services but rejects negative prices", () => { const item = { id: "one", deptId: "d-recp", cat: "service", name: { en: "", ar: "", fa: "حوله" }, desc: { en: "", ar: "", fa: "" }, price: 0 }; expect(menuItemSchema.safeParse(item).success).toBe(true); expect(menuItemSchema.safeParse({ ...item, price: -1 }).success).toBe(false); });
  it("caps photos at 5 MB", () => { expect(IMAGE_LIMIT).toBe(5242880); });
  it("rejects disguised non-image files", () => { expect(imageExtension(new TextEncoder().encode('<svg>not a photo</svg>'))).toBeNull(); expect(imageExtension(new Uint8Array([255,216,255]))).toBe('jpg'); });
});
