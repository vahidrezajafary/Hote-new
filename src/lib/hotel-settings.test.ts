import { describe, expect, it } from "vitest";
import { DEFAULT_HOTEL, hotelImage, hotelSettings, hotelSettingsSchema } from "./hotel-settings";
describe("per-hotel settings", () => {
  it("saves another hotel's identity without changing defaults", () => { const parsed = hotelSettingsSchema.parse({ ...DEFAULT_HOTEL, name: "Second", hotelName: "Second Hotel", email: "", media: {} }); expect(hotelSettings(parsed).hotelName).toBe("Second Hotel"); expect(DEFAULT_HOTEL.hotelName).not.toBe("Second Hotel"); });
  it("explicit image removal overrides the bundled default", () => { expect(hotelImage(hotelSettings({ media: { logo: { removed: true } } }), "logo", "bundled.jpg")).toBeUndefined(); });
  it("replacement uses signed image instead of default", () => { expect(hotelImage(hotelSettings({ media: { logo: { url: "signed.jpg" } } }), "logo", "bundled.jpg")).toBe("signed.jpg"); });
  it("never shows another image when the replacement URL is unavailable", () => { expect(hotelImage(hotelSettings({ media: { logo: { path: "menu/ab12.webp" } } }), "logo", "bundled.jpg")).toBeUndefined(); });
  it("rejects unscoped storage paths", () => { expect(hotelSettingsSchema.safeParse({ ...DEFAULT_HOTEL, media: { logo: { path: "../../secret" } } }).success).toBe(false); });
});