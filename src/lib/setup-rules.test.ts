import { describe, it, expect } from "vitest";
import { makeSeed } from "./seed";
import { DEFAULT_HOTEL } from "./hotel-settings";
import { EMPTY_SETUP, handoverConfirmed, setupReadiness, setupStateSchema } from "./setup-rules";
import {businessPreset} from "./business";
import { TR_MARKET } from "./market";
const hotel = { ...DEFAULT_HOTEL, phone: "+90 555 123 4567", address: "Istanbul" };
describe("hotel handover readiness", () => {
  it("requires actual rooms only when accommodation is installed",()=>{
    const db=makeSeed();
    expect(setupReadiness(db,0).find(r=>r.id==="rooms")?.ok).toBe(false);
    expect(setupReadiness(db,2).find(r=>r.id==="rooms")?.ok).toBe(true);
    expect(setupReadiness({...db,business:businessPreset("restaurant")},0).some(r=>r.id==="rooms")).toBe(false);
  });
  it("does not treat clicking through steps as completed practical tests", () => {
    expect(handoverConfirmed({ ...EMPTY_SETUP, step: 6 })).toBe(false);
    expect(EMPTY_SETUP.printer).toBe("later");
    expect(setupStateSchema.safeParse({ ...EMPTY_SETUP, step: 7 }).success).toBe(false);
  });
  it("requires contact details and an active manager", () => {
    const db = { ...makeSeed(), hotel, users: [] };
    expect(setupReadiness(db).find((c) => c.id === "identity")?.ok).toBe(true);
    expect(setupReadiness(db).find((c) => c.id === "manager")?.ok).toBe(false);
    expect(
      setupReadiness({ ...db, hotel: { ...hotel, address: "" } }).find((c) => c.id === "identity")
        ?.ok,
    ).toBe(false);
  });
  it("rejects visible unpriced custom items but allows genuine free services", () => {
    const db = makeSeed();
    const first = db.menu[0]!;
    expect(
      setupReadiness({ ...db, menu: [{ ...first, price: 0, priceReviewRequired: true }] }).find(
        (c) => c.id === "menu",
      )?.ok,
    ).toBe(false);
    expect(
      setupReadiness({ ...db, menu: [{ ...first, price: 0, priceReviewRequired: false }] }).find(
        (c) => c.id === "menu",
      )?.ok,
    ).toBe(true);
    expect(
      setupReadiness({
        ...db,
        menu: [{ ...first, price: 0, priceReviewRequired: true, active: false }],
      }).find((c) => c.id === "menu")?.ok,
    ).toBe(true);
  });
  it("requires menu for active service departments, but reception may use free-form requests", () => {
    const db = makeSeed();
    expect(setupReadiness({ ...db, menu: [] }).find((c) => c.id === "services")?.ok).toBe(false);
    expect(
      setupReadiness({
        ...db,
        depts: db.depts.filter((d) => d.kind === "reception"),
        menu: [],
      }).find((c) => c.id === "services")?.ok,
    ).toBe(true);
  });
  it("checks the Turkish operational name rather than the Persian fallback", () => {
    const db = makeSeed();
    const item = { ...db.menu[0]!, name: { fa: "غذا", en: "Food", ar: "طعام", tr: "" } };
    expect(
      setupReadiness({ ...db, market: TR_MARKET, menu: [item] }).find((c) => c.id === "menu")?.ok,
    ).toBe(false);
    expect(
      setupReadiness({
        ...db,
        market: TR_MARKET,
        menu: [{ ...item, name: { ...item.name, tr: "Yemek" } }],
      }).find((c) => c.id === "menu")?.ok,
    ).toBe(true);
  });
});
