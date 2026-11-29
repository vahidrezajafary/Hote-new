import { createFileRoute } from "@tanstack/react-router";
import { relayBody } from "@/lib/print-rules";
export const Route = createFileRoute("/api/public/print-agent")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { agentForToken, renderJobs, hashToken } = await import("@/lib/print.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const sb = supabaseAdmin as any;
        const headers = { "Cache-Control": "no-store" };
        if (Number(request.headers.get("content-length") ?? 0) > 65536)
          return Response.json({ error: "too_large" }, { status: 413, headers });
        const text = await request.text();
        if (text.length > 65536)
          return Response.json({ error: "too_large" }, { status: 413, headers });
        let json: unknown;
        try {
          json = JSON.parse(text);
        } catch {
          return Response.json({ error: "invalid" }, { status: 400, headers });
        }
        const parsed = relayBody.safeParse(json);
        if (!parsed.success)
          return Response.json({ error: "agent_v2_required" }, { status: 400, headers });
        const d = parsed.data;
        try {
          if (d.action === "pair") {
            const {requireBusinessModule}=await import("@/lib/business.server");await requireBusinessModule(sb,"printing");
            const { randomBytes } = await import("node:crypto");
            const key = "elyp_" + randomBytes(32).toString("hex");
            const r = await sb.rpc("hotel_print_pair", {
              p_code: await hashToken(d.code),
              p_token: await hashToken(key),
              p_platform: d.platform,
            });
            if (r.error)
              return Response.json({ error: "pairing_expired_or_used" }, { status: 403, headers });
            return Response.json({ key, agentId: r.data, protocol: 2 }, { headers });
          }
          const agent = await agentForToken(
            request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null,
          );
          if (!agent) return Response.json({ error: "unauthorized" }, { status: 401, headers });
          const check = (r: any) => {
            if (r.error) throw Error("relay_failed");
            return r.data;
          };
          if (d.action === "result") {
            check(
              await sb.rpc("hotel_print_result", {
                p_agent: agent.id,
                p_job: d.jobId,
                p_lease: d.leaseId,
                p_status: d.status,
                p_error: d.error,
                p_spool: d.spoolId,
              }),
            );
            return Response.json({ ok: true }, { headers });
          }
          if (d.action === "probe") {
            check(await sb.rpc("hotel_print_probe_ack", { p_agent: agent.id, p_probe: d.id }));
            return Response.json({ ok: true }, { headers });
          }
          const heartbeat = check(
            await sb.rpc("hotel_print_heartbeat", {
              p_agent: agent.id,
              p_printers: d.printers,
              p_states: d.states,
              p_platform: d.platform,
              p_version: d.version,
              p_latency: d.latencyMs,
            }),
          );
          const j = check(await sb.rpc("hotel_print_claim", { p_agent: agent.id }));
          let jobs: any[] = [];
          if (j) {
            try {
              const printers = check(
                await sb
                  .from("hotel_printers")
                  .select("id,system_name,label,paper,copies")
                  .eq("id", j.printer_id),
              );
              jobs = await renderJobs([j], printers);
              if (!jobs.length) throw Error("receipt_missing");
              jobs = jobs.map((x) => ({ ...x, leaseId: j.lease_id }));
            } catch {
              check(
                await sb.rpc("hotel_print_result", {
                  p_agent: agent.id,
                  p_job: j.id,
                  p_lease: j.lease_id,
                  p_status: "failed",
                  p_error: "receipt_unavailable",
                  p_spool: "",
                }),
              );
            }
          }
          return Response.json({ ...heartbeat, jobs, protocol: 2 }, { headers });
        } catch {
          return Response.json({ error: "relay_unavailable" }, { status: 503, headers });
        }
      },
    },
  },
});
