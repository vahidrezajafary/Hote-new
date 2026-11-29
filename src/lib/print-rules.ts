import { z } from "zod";
export const printerSchema = z.object({
  id: z.string().uuid().optional(),
  agentId: z.string().uuid(),
  systemName: z.string().trim().min(1).max(200),
  label: z.string().trim().min(1).max(80),
  paper: z.enum(["80", "58", "A4"]),
  copies: z.number().int().min(1).max(5),
  deptIds: z.array(z.string().min(1).max(64)).max(50),
  active: z.boolean(),
});
export function printServerUrl(value: string) {
  const u = new URL(value);
  if (u.username || u.password || u.search || u.hash || u.pathname !== "/")
    throw Error("server_origin_required");
  if (
    u.protocol !== "https:" &&
    !(u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))
  )
    throw Error("https_required");
  return u.origin;
}
export const connectionSchema = z
  .object({
    mode: z.enum(["local", "cloud"]),
    url: z.string().max(300).transform(printServerUrl),
  })
  .refine(
    (c) =>
      c.mode !== "cloud" || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(c.url).hostname),
    { message: "cloud_requires_public_origin", path: ["url"] },
  );
export const relayBody = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("pair"),
    code: z.string().min(24).max(100),
    platform: z.enum(["windows", "linux"]),
  }),
  z.object({
    action: z.literal("poll"),
    protocol: z.literal(2),
    printers: z.array(z.string().max(200)).max(100),
    states: z
      .array(z.object({ name: z.string().max(200), state: z.string().max(300) }))
      .max(100)
      .default([]),
    platform: z.enum(["windows", "linux"]),
    version: z.string().max(30),
    latencyMs: z.number().int().min(0).max(60000).nullable().default(null),
  }),
  z.object({
    action: z.literal("result"),
    jobId: z.string().uuid(),
    leaseId: z.string().uuid(),
    status: z.enum(["submitted", "failed", "uncertain"]),
    error: z.string().max(500).default(""),
    spoolId: z.string().max(200).default(""),
  }),
  z.object({ action: z.literal("probe"), id: z.string().uuid() }),
]);
export function connectionOnline(lastSeen: string | null, serverTime: string, elapsed = 0) {
  return !!lastSeen && Date.parse(serverTime) + elapsed - Date.parse(lastSeen) < 30000;
}
export function shellQuote(s: string) {
  return "'" + s.replaceAll("'", "'\"'\"'") + "'";
}
export function powershellQuote(s: string) {
  return "'" + s.replaceAll("'", "''") + "'";
}

// The short-lived pairing code travels with the validated origin; no permanent key is included.
export function setupCode(url: string, code: string) {
  return "ELY2:" + btoa(JSON.stringify({ url: printServerUrl(url), code }));
}
