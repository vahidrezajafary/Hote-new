import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const inputSchema = z.object({
  token: z.string().min(1).max(10000),
  action: z.enum(["status", "save", "connect", "disconnect", "test"]),
  config: z.string().max(65536).optional(),
});
export const apiSecureLink = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<any> => {
    const { accountForToken } = await import("./accounts.server");
    const owner = await accountForToken(data.token);
    if (owner?.role !== "admin") throw new Error("Forbidden");
    const url = process.env["HOTEL_SECURE_LINK_URL"];
    const key = process.env["HOTEL_CONTROL_KEY"];
    if (!url || !key)
      return {
        available: false,
      };
    const body = JSON.stringify({ action: data.action, config: data.config });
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
    return result;
  });
