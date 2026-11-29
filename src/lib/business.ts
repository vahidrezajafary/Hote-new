import { z } from "zod";
import type { Dept } from "./seed";
export const BUSINESS_KINDS = ["hotel", "restaurant", "cafe", "mixed"] as const;
export const MODULE_KEYS = [
  "restaurant",
  "cafe",
  "lounge",
  "reception",
  "housekeeping",
  "laundry",
  "spa",
  "halls",
  "custom",
  "accommodation",
  "assistant",
  "liveTranslation",
  "printing",
] as const;
export type ModuleKey = (typeof MODULE_KEYS)[number];
export const MODULE_LABELS: Record<ModuleKey, string> = {
  housekeeping: "خانه‌داری و نظافت",
  accommodation: "مدیریت اتاق و اقامت",
  restaurant: "رستوران و غذا",
  cafe: "کافه و نوشیدنی",
  lounge: "لانژ",
  reception: "پذیرش و خدمات اقامت",
  laundry: "خشکشویی و لاندری",
  spa: "استخر و اسپا",
  halls: "سالن و رویداد",
  custom: "بخش‌های اختصاصی",
  assistant: "دستیار هوشمند",
  liveTranslation: "مکالمه با ترجمهٔ زنده",
  printing: "چاپگرها و چاپ خودکار",
};
export const BUSINESS_LABELS = {
  hotel: "هتل و مجموعهٔ اقامتی",
  restaurant: "رستوران مستقل",
  cafe: "کافه مستقل",
  mixed: "مجموعهٔ خدماتی / ترکیبی",
};
export const businessSchema = z
  .object({
    kind: z.enum(BUSINESS_KINDS),
    location: z.enum(["room", "table", "counter"]),
    modules: z.array(z.enum(MODULE_KEYS)).min(1).max(MODULE_KEYS.length),
  })
  .strict()
  .superRefine((v, c) => {
    if (new Set(v.modules).size !== v.modules.length)
      c.addIssue({ code: "custom", message: "duplicate_modules" });
    if (
      !v.modules.some(
        (m) => !["accommodation", "assistant", "liveTranslation", "printing"].includes(m),
      )
    )
      c.addIssue({ code: "custom", message: "service_module_required" });
  });
export type Business = z.infer<typeof businessSchema>;
export const HOTEL_BUSINESS: Business = {
  kind: "hotel",
  location: "room",
  modules: [...MODULE_KEYS],
};
export function businessOf(value?: unknown): Business {
  return value == null
    ? { ...HOTEL_BUSINESS, modules: [...MODULE_KEYS] }
    : businessSchema.parse(value);
}
export function moduleEnabled(business: unknown, key: ModuleKey) {
  return businessOf(business).modules.includes(key);
}
export function businessDeptActive(dept: Dept | undefined, business?: unknown) {
  return !!dept && dept.active !== false && moduleEnabled(business, dept.kind);
}
export function businessPreset(kind: Business["kind"]): Business {
  if (kind === "hotel") return businessOf();
  return {
    kind,
    location: kind === "mixed" ? "counter" : "table",
    modules: [
      ...((kind === "cafe"
        ? ["cafe"]
        : kind === "restaurant"
          ? ["restaurant"]
          : ["restaurant", "cafe", "custom"]) as ModuleKey[]),
      "assistant",
      "liveTranslation",
      "printing",
    ],
  };
}
export function locationLabel(business: unknown, lang: string) {
  const v = businessOf(business).location;
  return (
    (
      {
        room: { fa: "اتاق", tr: "Oda", ar: "الغرفة", en: "Room" },
        table: { fa: "میز", tr: "Masa", ar: "الطاولة", en: "Table" },
        counter: { fa: "محل تحویل", tr: "Teslim noktası", ar: "مكان الاستلام", en: "Pickup point" },
      }[v] as Record<string, string>
    )[lang] || { room: "Room", table: "Table", counter: "Pickup point" }[v]
  );
}
