import { businessDeptActive, moduleEnabled } from "./business";
import { z } from "zod";
import type { DB } from "./seed";
import { hotelSettingsSchema } from "./hotel-settings";

export const SETUP_STEPS = [
  "نوع کسب‌وکار و کشور",
  "مشخصات مجموعه",
  "بخش‌ها و منو",
  "مدیر و کارکنان",
  "زبان و ارز مهمان",
  "اتصال‌ها",
  "بررسی و تحویل",
] as const;
export const HANDOVER_CHECKS = {
  prices: "منو، قیمت‌های نمونه و خدمات فعال را با مسئول مجموعه بررسی کردم.",
  staff: "حساب مدیر، نقش‌ها و دسترسی کارکنان هر بخش را بررسی کردم.",
  guest: "نمایش منو و زبان مهمان را در پیش‌نمایش مسئول نصب بررسی کردم.",
  cash: "ثبت پرداخت نقدی، کارت‌خوان و تحویل شیفت را آزمایش کردم.",
  backup: "نسخهٔ پشتیبان و روش بازیابی و روشن‌کردن دوبارهٔ برنامه را تحویل دادم.",
} as const;
export const setupStateSchema = z.object({
  step: z.number().int().min(0).max(6).default(0),
  checks: z
    .object({
      prices: z.boolean(),
      staff: z.boolean(),
      guest: z.boolean(),
      cash: z.boolean(),
      backup: z.boolean(),
    })
    .default({ prices: false, staff: false, guest: false, cash: false, backup: false }),
  printer: z.enum(["pdf", "connected", "later"]).default("later"),
  access: z.enum(["local", "https"]).default("local"),
  ai: z.enum(["later", "verified"]).default("later"),
  notes: z.string().trim().max(2000).default(""),
});
export type SetupState = z.infer<typeof setupStateSchema>;
export const EMPTY_SETUP = setupStateSchema.parse({});
export function setupReadiness(
  db: Pick<DB, "business" | "hotel" | "market" | "depts" | "menu" | "users">,
  roomCount = 0,
) {
  const active = db.depts.filter((d) => businessDeptActive(d, db.business));
  const published = db.menu.filter(
    (m) => !m.removed && m.active !== false && active.some((d) => d.id === m.deptId),
  );
  return [
    ...(moduleEnabled(db.business, "accommodation")
      ? [{ id: "rooms", step: 2, label: "تعریف حداقل یک اتاق فعال", ok: roomCount > 0 }]
      : []),
    {
      id: "identity",
      step: 1,
      label: "مشخصات و راه تماس مجموعه",
      ok:
        hotelSettingsSchema.safeParse(db.hotel).success &&
        Boolean(db.hotel?.phone.trim() && db.hotel?.address.trim()),
    },
    {
      id: "manager",
      step: 3,
      label: "حساب مدیر فعال",
      ok: db.users.some((u) => u.role === "admin" && u.active !== false && Boolean(u.username)),
    },
    { id: "departments", step: 2, label: "حداقل یک بخش فعال", ok: active.length > 0 },
    {
      id: "services",
      step: 2,
      label: "منوی بخش‌های خدماتی فعال",
      ok: active
        .filter((d) => d.kind !== "reception")
        .every((d) => published.some((m) => m.deptId === d.id)),
    },
    {
      id: "menu",
      step: 2,
      label: "قیمت و نام اقلام قابل سفارش",
      ok: published.every(
        (m) =>
          !m.priceReviewRequired &&
          Number.isSafeInteger(m.price) &&
          m.price >= 0 &&
          Boolean(m.name[db.market?.staffLanguage ?? "fa"]?.trim()),
      ),
    },
  ];
}
export function handoverConfirmed(state: SetupState) {
  return Object.values(state.checks).every(Boolean);
}
