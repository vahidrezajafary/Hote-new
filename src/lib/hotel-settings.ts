import { z } from "zod";
import { BRAND } from "@/config/brand";
export const mediaSchema = z.object({ path: z.string().regex(/^menu\/[a-f0-9-]+\.(jpg|png|webp)$/).optional(), removed: z.boolean().optional() });
export type HotelMedia = z.infer<typeof mediaSchema> & { url?: string };
export const hotelSettingsSchema = z.object({
  name: z.string().trim().min(1).max(80), hotelName: z.string().trim().min(1).max(120),
  email: z.union([z.literal(""), z.string().email().max(200)]), phone: z.string().trim().max(80),
  address: z.string().trim().max(500), footer: z.string().trim().max(300),
  media: z.record(z.string().regex(/^(logo|slide-[0-2]|dept-[a-zA-Z0-9_-]+)$/), mediaSchema).refine(v => Object.keys(v).length <= 100),
});
export type HotelSettings = Omit<z.infer<typeof hotelSettingsSchema>, "media"> & { media: Record<string, HotelMedia> };
export const DEFAULT_HOTEL: HotelSettings = { ...BRAND, phone: "", address: "", footer: "", media: {} };
export function hotelSettings(value?: Partial<HotelSettings>): HotelSettings { return { ...DEFAULT_HOTEL, ...value, media: value?.media ?? {} }; }
export function hotelImage(settings: HotelSettings, key: string, fallback?: string) { const media = settings.media[key]; return media?.removed ? undefined : media?.url || (media?.path ? undefined : fallback); }