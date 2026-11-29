import { createMiddleware } from "@tanstack/react-start";

// These endpoints supply only authentication or their own redacted public projection.
export const launchBootstrapFunctions = new Set(["apiLogin", "apiLoad", "apiHotelIdentity"]);
export const launchMiddleware = createMiddleware({ type: "function" }).server(async ({ next, data, serverFnMeta }) => {
  if (launchBootstrapFunctions.has(serverFnMeta.name)) return next();
  const { launchState, isInstaller } = await import("./launch.server");
  if ((await launchState()).activated_at) return next();
  const { accountForToken } = await import("./accounts.server");
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const token = (data as { token?: unknown } | undefined)?.token ?? getRequestHeader("authorization")?.replace(/^Bearer\s+/i, "");
  if (!await isInstaller(await accountForToken(token))) throw new Error("installation_required");
  // The installation operator can configure and explicitly preview existing protected tools.
  // Their individual role/ACL checks still run in every handler.
  return next();
});
