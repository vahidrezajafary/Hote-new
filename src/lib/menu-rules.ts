import { z } from "zod";
import { LANG_CODES } from "./i18n";
import type { DeptKind, MenuItem } from "./seed";

export const IMAGE_LIMIT = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const imageExtension = (bytes: Uint8Array): string | null => {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return "png";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "webp";
  return null;
};
export const defaultCategory = (kind: DeptKind): NonNullable<MenuItem["cat"]> =>
  kind === "cafe" ? "hot" : ["laundry", "spa", "halls", "reception", "custom"].includes(kind) ? "service" : "food";
const extraLabels = Object.fromEntries(LANG_CODES.filter((l) => !["en", "ar", "fa"].includes(l)).map((l) => [l, z.string().trim().max(4000).optional()]));
const labels = z.object({ en: z.string().trim().max(4000), ar: z.string().trim().max(4000), fa: z.string().trim().max(4000), ...extraLabels });
export const menuItemSchema = z.object({
  id: z.string().min(1).max(64), deptId: z.string().min(1).max(64),
  priceIsSample: z.boolean().optional(), priceReviewRequired: z.boolean().optional(), active: z.boolean().optional(), removed: z.boolean().optional(), menuGroup: z.string().trim().min(1).max(100).optional(), cuisines: z.array(z.string().max(40)).max(10).optional(), libraryId: z.string().max(64).optional(), sample: z.boolean().optional(),
  cat: z.enum(["food", "hot", "cold", "service"]),
  name: labels.refine((v) => Object.values(v).some(Boolean)), desc: labels,
  price: z.number().finite().int().min(0).max(999999999),
  image: z.string().max(4096).optional(), imagePath: z.string().regex(/^menu\/[a-f0-9-]+\.(jpg|png|webp)$/).optional(), imageRemoved: z.boolean().optional(),
  details: z.object({ about: labels, contents: labels, mins: z.number().finite().min(0).max(100000).optional() }).optional(),
});
export function fillLabels<T extends { en: string; ar: string; fa: string }>(value: T): T {
  const fallback = value.en.trim() || value.fa.trim() || value.ar.trim() || Object.values(value).find(v => typeof v === "string" && v.trim())?.trim() || "";
  return { ...value, en: value.en.trim() || fallback, ar: value.ar.trim() || fallback, fa: value.fa.trim() || fallback };
}