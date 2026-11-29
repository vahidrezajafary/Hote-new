import { businessOf } from "./business";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { EMPTY_SETUP, handoverConfirmed, setupReadiness, setupStateSchema } from "./setup-rules";
import { marketOf } from "./market";
import type { DB } from "./seed";
const token = z.string().min(1).max(10000);
async function snapshot(t: string) {
  const { installer } = await import("./installation.functions");
  const { sb, user } = await installer(t);
  const { launchState } = await import("./launch.server");
  const launch = await launchState();
  const [configs, profiles, roles, rooms] = await Promise.all([
    sb
      .from("app_config")
      .select("id,data")
      .in("id", ["main", "installation", "installation_setup", "installation_business"]),
    sb.from("profiles").select("id,username,display_name,active,language,dept_id").order("id"),
    sb.from("user_roles").select("user_id,role").order("user_id"),
    sb
      .from("hotel_rooms" as never)
      .select("id,number,floor,room_type,capacity,active")
      .order("id"),
  ]);
  if (configs.error || profiles.error || roles.error || rooms.error)
    throw new Error("setup_unavailable");
  const cfg = configs.data.find((c) => c.id === "main")?.data as unknown as DB | undefined;
  if (!cfg) throw new Error("setup_unavailable");
  const market = marketOf(configs.data.find((c) => c.id === "installation")?.data);
  const business = businessOf(configs.data.find((c) => c.id === "installation_business")?.data);
  const users = (profiles.data ?? []).map((p) => ({
    id: p.id,
    username: p.username,
    name: p.display_name,
    active: p.active,
    role: roles.data.find((r) => r.user_id === p.id)?.role ?? "guest",
  })) as DB["users"];
  const roomList = (rooms.data ?? []) as unknown as {
    id: string;
    number: string;
    floor: string;
    room_type: string;
    capacity: number;
    active: boolean;
  }[];
  const readiness = setupReadiness(
    { ...cfg, market, business, users },
    roomList.filter((r) => r.active).length,
  );
  const staffRoles = roles.data.filter((r) => r.role !== "guest");
  const staffProfiles = profiles.data.filter((p) => staffRoles.some((r) => r.user_id === p.id));
  const { createHash } = await import("node:crypto");
  // Hash stored settings, never signed media URLs, passwords or session tokens.
  const revision = createHash("sha256")
    .update(
      JSON.stringify({
        version: launch.revision,
        hotel: cfg.hotel,
        depts: cfg.depts,
        menu: cfg.menu,
        rates: cfg.rates,
        languages: cfg.languages,
        slides: cfg.slides,
        assistant: cfg.assistant,
        market,
        business,
        users: staffProfiles,
        roles: staffRoles,
        rooms: roomList,
      }),
    )
    .digest("hex");
  const raw = configs.data.find((c) => c.id === "installation_setup")?.data as
    Record<string, unknown> | undefined;
  const parsed = setupStateSchema.safeParse(raw?.["state"]);
  const state = parsed.success ? parsed.data : EMPTY_SETUP;
  const completedAt = typeof raw?.["completedAt"] === "string" ? raw["completedAt"] : null;
  const stale = Boolean(completedAt && raw?.["revision"] !== revision);
  const sampleCount = cfg.menu.filter((m) => !m.removed && m.priceIsSample).length;
  if ((await launchState()).revision !== launch.revision) throw new Error("setup_review_required");
  return {
    sb,
    user,
    version: launch.revision,
    result: {
      state,
      revision,
      readiness,
      completedAt,
      stale,
      activatedAt: launch.activated_at,
      sampleCount,
      summary: {
        market,
        business,
        hotelName: cfg.hotel?.hotelName ?? "",
        phone: cfg.hotel?.phone ?? "",
        address: cfg.hotel?.address ?? "",
      },
    },
  };
}
export const apiSetupLoad = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token }).parse(d))
  .handler(async ({ data }) => (await snapshot(data.token)).result);
export const apiSetupSave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({ token, state: setupStateSchema, finish: z.boolean(), revision: z.string().max(64) })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { sb, user, result, version } = await snapshot(data.token);
    if (
      data.finish &&
      (data.revision !== result.revision ||
        !handoverConfirmed(data.state) ||
        result.readiness.some((r) => !r.ok))
    )
      throw new Error("setup_review_required");
    const now = new Date().toISOString();
    const state =
      !data.finish && data.revision !== result.revision
        ? { ...data.state, checks: EMPTY_SETUP.checks }
        : data.state;
    // Changing the handover form invalidates its old completion rather than claiming success.
    const keep =
      result.completedAt &&
      !result.stale &&
      JSON.stringify({ ...state, step: 0 }) === JSON.stringify({ ...result.state, step: 0 });
    const completedAt = data.finish ? now : keep ? result.completedAt : null;
    const { error } = await sb.rpc("hotel_setup_save" as never, {
      p_actor: user.id, p_version: version, p_finish: data.finish,
      p_document: {
        state,
        revision: result.revision,
        completedAt,
        updatedAt: now,
        updatedBy: user.id,
      },
    } as never);
    if (error) throw new Error("setup_save_failed");
    return { ok: true, completedAt };
  });
