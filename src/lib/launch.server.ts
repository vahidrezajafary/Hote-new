import { supabaseAdmin as sb } from "@/integrations/supabase/client.server";
import type { User } from "./seed";

// Missing migration/state and database failures must never open an unfinished installation.
export async function launchState() {
  const r = await sb.from("hotel_installation_state" as never).select("revision,activated_at").eq("id", 1).single() as unknown as { data: {revision:number;activated_at:string|null}|null; error: unknown };
  if (r.error || !r.data) throw new Error("setup_unavailable");
  return r.data as { revision: number; activated_at: string | null };
}
export async function isInstaller(user: User | null) {
  if (!user || user.role !== "admin") return false;
  const r = await sb.from("app_config").select("data").eq("id", "installation_acl").maybeSingle();
  if (r.error) throw new Error("setup_unavailable");
  const ids = (r.data?.data as { userIds?: unknown } | undefined)?.userIds;
  return Array.isArray(ids) && ids.includes(user.id);
}
export async function launchAccess(user: User | null) {
  const [state, installer] = await Promise.all([launchState(), isInstaller(user)]);
  return { active: Boolean(state.activated_at), installer };
}
