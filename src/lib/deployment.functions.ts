import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { domainSettingsSchema } from "./deployment-rules";
const inputSchema = z.object({
  token: z.string().min(1).max(10000),
  action: z.enum(["status", "domain", "renew", "diagnose"]),
  settings: domainSettingsSchema.optional(),
  domain: z.string().max(253).optional(),
});
export type DeploymentStatus = {
  available: boolean;
  domain: string;
  email: string;
  domainOnly: boolean;
  certificate: { expiresAt: string; daysLeft: number; issuer: string } | null;
  storageFreeBytes: number | null;
  checkedAt: string;
  error?: string;
  mode?: "local" | "cloud";
  phase?: "unconfigured" | "pending" | "secure";
  autoRenew?: boolean;
  diagnostics?: {
    domain: string;
    addresses: string[];
    publicDNS: boolean;
    ports: { address: string; http: boolean; https: boolean }[];
    checkedAt: string;
    scope: string;
  } | null;
  events?: { at: string; kind: string; detail: string }[];
};
export const apiDeployment = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<DeploymentStatus> => {
    const { accountForToken } = await import("./accounts.server");
    const owner = await accountForToken(data.token);
    if (owner?.role !== "admin") throw new Error("Forbidden");
    const url = process.env["HOTEL_CONTROL_URL"];
    const key = process.env["HOTEL_CONTROL_KEY"];
    if (!url || !key)
      return {
        available: false,
        domain: "",
        email: "",
        domainOnly: false,
        certificate: null,
        storageFreeBytes: null,
        checkedAt: new Date().toISOString(),
      };
    if (data.action === "domain" && !data.settings) throw new Error("Invalid settings");
    const body = JSON.stringify({
      action: data.action,
      settings: data.settings,
      domain: data.domain,
    });
    const timestamp = String(Date.now());
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(key),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const bytes = await crypto.subtle.sign(
      "HMAC",
      cryptoKey,
      new TextEncoder().encode(`${timestamp}.${body}`),
    );
    const signature = Array.from(new Uint8Array(bytes))
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
    const response = await fetch(`${url}/control`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-control-time": timestamp,
        "x-control-signature": signature,
      },
      body,
      signal: AbortSignal.timeout(25000),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(typeof result.error === "string" ? result.error : "operation_failed");
    return result as DeploymentStatus;
  });
