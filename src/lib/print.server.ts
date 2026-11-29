import { marketOf } from "./market";
import { supabaseAdmin as sb } from "@/integrations/supabase/client.server";
import type { DB, Ticket } from "./seed";
import { receiptLines, testLines, receiptBlocks, testBlocks } from "./print-render";

export async function hashToken(token: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function agentForToken(token: string | null) {
  if (!token || token.length < 20 || token.length > 200) return null;
  const { data } = await sb.from("hotel_print_agents").select("id,revoked").eq("token_hash", await hashToken(token)).maybeSingle();
  return data && !data.revoked ? data : null;
}
type Job = { id: string; kind: string; ticket_id: string | null; attempts: number; printer_id: string };
type Printer = { id: string; system_name: string; label: string; paper: string; copies: number };
export async function renderJobs(jobs: Job[], printers: Printer[]) {
  const { data: cfg } = await sb.from("app_config").select("data").eq("id", "main").maybeSingle();
  const setting=await sb.from("app_config").select("data").eq("id","installation").maybeSingle();
  if(setting.error)throw new Error("installation_unavailable");
  const market=marketOf(setting.data?.data);
  const c = (cfg?.data ?? {}) as unknown as Partial<DB>;
  const ids = jobs.map(j => j.ticket_id).filter((x): x is string => !!x);
  const { data: rows } = ids.length ? await sb.from("tickets").select("id,data").in("id", ids) : { data: [] };
  const tickets = new Map((rows ?? []).map(r => [r.id, r.data as unknown as Ticket]));
  const guestIds = [...new Set([...tickets.values()].map(t => t.guestId))];
  const { data: guests } = guestIds.length ? await sb.from("profiles").select("id,display_name,room").in("id", guestIds) : { data: [] };
  const gmap = new Map((guests ?? []).map(g => [g.id, g]));
  return jobs.flatMap(j => {
    const p = printers.find(x => x.id === j.printer_id); if (!p) return [];
    const t = j.ticket_id ? tickets.get(j.ticket_id) : undefined;
    if (j.kind !== "test" && !t) return [];
    const g = t ? gmap.get(t.guestId) : undefined;
    const lines = t ? receiptLines({ market, ticket: t, hotelName: c.hotel?.hotelName, depts: c.depts ?? [], menu: c.menu ?? [], guestName: g?.display_name, room: g?.room, kind: j.kind }) : testLines(p.label, market.staffLanguage);
    const h = c.hotel as Record<string, string | undefined> | undefined;
    const blocks = t ? receiptBlocks({ market, ticket: t, hotelName: h?.["hotelName"], hotel: { hotelName: h?.["hotelName"], tagline: h?.["tagline"], phone: h?.["phone"], address: h?.["address"], footer: h?.["footer"] }, depts: c.depts ?? [], menu: c.menu ?? [], guestName: g?.display_name, room: g?.room, kind: j.kind }) : testBlocks(p.label, h?.["hotelName"], market.staffLanguage);
    return [{ direction: market.staffLanguage === "fa" ? "rtl" : "ltr", id: j.id, printer: p.system_name, paper: p.paper, copies: p.copies, lines, blocks }];
  });
}
