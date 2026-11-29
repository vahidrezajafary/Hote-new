import { z } from "zod";
export const domainSettingsSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .max(253)
    .regex(/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/),
  email: z.string().email().max(200),
  terms: z.literal(true),
  domainOnly: z.boolean(),
  mode: z.enum(["local", "cloud"]).default("local"),
});
export type DomainSettings = z.infer<typeof domainSettingsSchema>;
export function publicStorageUrl(url: string | undefined, internal?: string): string | undefined {
  if (!url || !internal) return url;
  const prefix = internal.replace(/\/$/, "");
  return url.startsWith(`${prefix}/storage/v1/`) ? `/supabase${url.slice(prefix.length)}` : url;
}
