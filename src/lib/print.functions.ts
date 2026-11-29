import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { printerSchema, connectionSchema } from "./print-rules";
const input = z.object({
  token: z.string().min(1).max(10000),
  action: z.enum([
    "load",
    "createAgent",
    "revokeAgent",
    "savePrinter",
    "deletePrinter",
    "test",
    "reprint",
    "setAuto",
    "connection",
    "probe",
  ]),
  enabled: z.boolean().optional(),
  name: z.string().trim().min(1).max(80).optional(),
  id: z.string().uuid().optional(),
  printer: printerSchema.optional(),
  connection: connectionSchema.optional(),
});
export type PrintAdminData = {
  agents: {
    id: string;
    name: string;
    printers: string[];
    last_seen: string | null;
    revoked: boolean;
    platform: string;
    version: string;
    connected: boolean;
    latency_ms: number | null;
    printer_states: { name: string; state: string }[];
    probe_requested_at: string | null;
    probe_ack_at: string | null;
  }[];
  printers: {
    id: string;
    agent_id: string;
    system_name: string;
    label: string;
    paper: string;
    copies: number;
    dept_ids: string[];
    active: boolean;
  }[];
  jobs: {
    id: string;
    printer_id: string;
    ticket_id: string | null;
    kind: string;
    status: string;
    attempts: number;
    error: string | null;
    created_at: string;
    spool_id: string | null;
  }[];
  events: {
    id: number;
    agent_id: string;
    kind: string;
    occurred_at: string;
    observed_at: string;
    detail: string;
  }[];
  pairing?: { code: string; expiresAt: string; agentId: string };
  autoPrint: boolean;
  serverTime: string;
  connection: { mode: "local" | "cloud"; url: string };
};
export const apiPrintAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data }): Promise<PrintAdminData> => {
    const { accountForToken } = await import("./accounts.server");
    const u = await accountForToken(data.token);
    if (u?.role !== "admin") throw Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    if(!['load','revokeAgent','deletePrinter'].includes(data.action)){const {requireBusinessModule}=await import('./business.server');await requireBusinessModule(sb,'printing');}
    const { hashToken } = await import("./print.server");
    const { randomBytes, randomUUID } = await import("node:crypto");
    const check = (r: any) => {
      if (r.error) throw Error("print_operation_failed");
      return r.data;
    };
    let pairing: PrintAdminData["pairing"];
    if (data.action === "createAgent") {
      const id = data.id ?? randomUUID(),
        code = randomBytes(24).toString("base64url"),
        expiresAt = new Date(Date.now() + 600000).toISOString();
      if (data.id) {
        check(
          await sb
            .from("hotel_print_agents")
            .select("id")
            .eq("id", id)
            .eq("revoked", false)
            .single(),
        );
        check(
          await sb
            .from("hotel_print_pairings")
            .update({ expires_at: new Date().toISOString() })
            .eq("agent_id", id)
            .is("used_at", null),
        );
      } else
        check(
          await sb.from("hotel_print_agents").insert({
            id,
            name: data.name ?? "Print computer",
            token_hash: await hashToken(randomBytes(32).toString("hex")),
          }),
        );
      try {
        check(
          await sb
            .from("hotel_print_pairings")
            .insert({ agent_id: id, code_hash: await hashToken(code), expires_at: expiresAt }),
        );
      } catch (e) {
        if (!data.id) await sb.from("hotel_print_agents").delete().eq("id", id);
        throw e;
      }
      pairing = { code, expiresAt, agentId: id };
    } else if (data.action === "revokeAgent" && data.id) {
      check(
        await sb
          .from("hotel_print_agents")
          .update({ revoked: true, connected: false })
          .eq("id", data.id),
      );
      check(await sb.from("hotel_print_events").insert({ agent_id: data.id, kind: "revoked" }));
    } else if (data.action === "savePrinter" && data.printer) {
      const p = data.printer;
      const a = check(
        await sb.from("hotel_print_agents").select("printers,revoked").eq("id", p.agentId).single(),
      );
      if (a.revoked || !a.printers.includes(p.systemName)) throw Error("printer_not_discovered");
      const cfg = check(await sb.from("app_config").select("data").eq("id", "main").single());
      if (p.deptIds.some((id) => !cfg.data.depts.some((d: any) => d.id === id)))
        throw Error("invalid_department");
      const row = {
        agent_id: p.agentId,
        system_name: p.systemName,
        label: p.label,
        paper: p.paper,
        copies: p.copies,
        dept_ids: [...new Set(p.deptIds)],
        active: p.active,
      };
      check(
        p.id
          ? await sb
              .from("hotel_printers")
              .update(row)
              .eq("id", p.id)
              .eq("archived", false)
              .select("id")
              .single()
          : await sb.from("hotel_printers").insert(row),
      );
    } else if (data.action === "deletePrinter" && data.id) {
      check(
        await sb.from("hotel_printers").update({ active: false, archived: true }).eq("id", data.id),
      );
      check(
        await sb
          .from("hotel_print_jobs")
          .update({ status: "cancelled", error: "printer_archived" })
          .eq("printer_id", data.id)
          .eq("status", "pending"),
      );
    } else if ((data.action === "test" || data.action === "reprint") && data.id) {
      let pid = data.id,
        ticket: string | null = null;
      if (data.action === "reprint") {
        const j = check(
          await sb
            .from("hotel_print_jobs")
            .select("printer_id,ticket_id")
            .eq("id", data.id)
            .single(),
        );
        pid = j.printer_id;
        ticket = j.ticket_id;
      }
      const p = check(
        await sb.from("hotel_printers").select("active,archived,agent_id").eq("id", pid).single(),
      );
      const a = check(
        await sb.from("hotel_print_agents").select("revoked").eq("id", p.agent_id).single(),
      );
      if (!p.active || p.archived || a.revoked) throw Error("printer_disabled");
      check(
        await sb
          .from("hotel_print_jobs")
          .insert({ printer_id: pid, ticket_id: ticket, kind: ticket ? "reprint" : "test" }),
      );
    } else if (data.action === "setAuto" && typeof data.enabled === "boolean")
      check(
        await sb
          .from("hotel_print_settings")
          .update({ auto_print: data.enabled, updated_at: new Date().toISOString() })
          .eq("id", "main"),
      );
    else if (data.action === "connection" && data.connection)
      check(
        await sb
          .from("hotel_print_settings")
          .update({ connection_mode: data.connection.mode, server_url: data.connection.url })
          .eq("id", "main"),
      );
    else if (data.action === "probe" && data.id)
      check(
        await sb
          .from("hotel_print_agents")
          .update({
            probe_id: randomUUID(),
            probe_requested_at: new Date().toISOString(),
            probe_ack_at: null,
          })
          .eq("id", data.id)
          .eq("revoked", false),
      );
    if (data.action !== "load")
      check(
        await sb
          .from("hotel_audit")
          .insert({ actor_id: u.id, action: "print_" + data.action, entity_id: data.id ?? null }),
      );
    check(await sb.rpc("hotel_print_sweep"));
    const [a, p, j, e, st] = await Promise.all([
      sb
        .from("hotel_print_agents")
        .select(
          "id,name,printers,last_seen,revoked,platform,version,connected,latency_ms,printer_states,probe_requested_at,probe_ack_at",
        )
        .order("created_at"),
      sb
        .from("hotel_printers")
        .select("id,agent_id,system_name,label,paper,copies,dept_ids,active")
        .eq("archived", false)
        .order("created_at"),
      sb
        .from("hotel_print_jobs")
        .select("id,printer_id,ticket_id,kind,status,attempts,error,created_at,spool_id")
        .order("created_at", { ascending: false })
        .limit(100),
      sb
        .from("hotel_print_events")
        .select("id,agent_id,kind,occurred_at,observed_at,detail")
        .order("id", { ascending: false })
        .limit(100),
      sb
        .from("hotel_print_settings")
        .select("auto_print,connection_mode,server_url")
        .eq("id", "main")
        .single(),
    ]);
    const settings = check(st);
    return {
      agents: check(a),
      printers: check(p),
      jobs: check(j),
      events: check(e),
      autoPrint: settings.auto_print,
      connection: { mode: settings.connection_mode, url: settings.server_url },
      serverTime: new Date().toISOString(),
      ...(pairing ? { pairing } : {}),
    };
  });
