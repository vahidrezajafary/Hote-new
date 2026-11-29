import {deliveryLabel,deliveryText} from '@/lib/delivery';
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BellRing, ChefHat, Coffee, WashingMachine, ConciergeBell, Sofa, Waves, Presentation, Sparkles, Play, Check, Inbox } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useMoney } from "@/lib/money";
import { ALL_PRESETS, STAFF_REPLIES, type Status, type Ticket } from "@/lib/seed";
import { setStatus, timeAgo, ticketTotal } from "@/lib/tickets";
import { TicketText, ChatThread, StatusBadge, TicketBody } from "./panel";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { OrderCreateDialog } from "./OrderCreateDialog";
import { usePanelActivity } from "./PanelActivity";

// Row colours by status: received = orange, in progress = blue, delivered = green.
const ROW: Record<Status, string> = {
  new: "border-s-warning bg-warning/10",
  progress: "border-s-info bg-info/12",
  done: "border-s-success bg-success/10",
  cancelled: "border-s-border opacity-55",
};

export function TicketBoard({ tickets, showDept, alerts = true, onManageRooms, onManageGuests }: { tickets: Ticket[]; showDept?: boolean; alerts?: boolean; onManageRooms?: (() => void) | undefined; onManageGuests?: (() => void) | undefined }) {
  const panelActive = usePanelActivity();
  const { db, update, ready } = useStore(); const { t, tl, lang } = useLang(); const money = useMoney();
  const [filter, setFilter] = useState<Status | "all">("new");
  const [sel, setSel] = useState<string | null>(null);
  const [popup, setPopup] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const sorted = useMemo(() => [...tickets].sort((a, b) => b.createdAt - a.createdAt), [tickets]);
  const list = useMemo(() => sorted.filter((x) => filter === "all" || x.status === filter), [sorted, filter]);
  const tk = tickets.find((x) => x.id === sel) ?? null;
  const counts = (s: Status) => tickets.filter((x) => x.status === s).length;
  const waiting = sorted.filter((x) => x.status === "new");

  // Pop up each order that arrives while the screen is open.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (!seen.current) { seen.current = new Set(tickets.map((x) => x.id)); return; }
    const known = seen.current;
    const fresh = tickets.filter((x) => !known.has(x.id));
    fresh.forEach((x) => known.add(x.id));
    const n = fresh.find((x) => x.status === "new");
    if (panelActive.current && alerts && n) setPopup((p) => p ?? n.id);
  }, [tickets, ready, alerts]);
  const pop = tickets.find((x) => x.id === popup) ?? null;
  useEffect(() => { if (pop && pop.status !== "new") setPopup(null); }, [pop]);

  const act = (id: string, s: Status) => update((d) => setStatus(d, id, s));
  function startIcon(deptId: string, size: string) {
    const kind = db.depts.find(d => d.id === deptId)?.kind ?? "custom";
    const Icon = {restaurant:ChefHat,cafe:Coffee,laundry:WashingMachine,reception:ConciergeBell,lounge:Sofa,spa:Waves,halls:Presentation,housekeeping:Sparkles,custom:Play}[kind];
    return <Icon className={size} aria-hidden="true" />;
  }
  const summary = (x: Ticket) => x.items.map((i) => `${i.qty}× ${tl(db.menu.find((m) => m.id === i.itemId)?.name)}`).join("، ") || x.presets.map(key => tl(ALL_PRESETS[key])).join("، ") || (x.note ? <TicketText tk={x}/> : "");

  return (
    <div className="mx-auto w-full max-w-6xl">
      <section className="ticket-surface overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap gap-2 border-b border-border p-3">
          <OrderCreateDialog onManageRooms={onManageRooms} onManageGuests={onManageGuests} />
          {(["new", "progress", "done", "all"] as const).map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn("rounded-full px-4 py-2 text-sm font-semibold transition-colors", filter === f ? "bg-gold text-primary-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground")}>
              <span className={cn("me-2 inline-block h-2.5 w-2.5 rounded-full", f === "new" ? "bg-warning" : f === "progress" ? "bg-info" : f === "done" ? "bg-success" : "bg-muted-foreground")} />
              {t(f === "all" ? "all" : f === "new" ? "st_new" : f === "progress" ? "st_progress" : "st_done")} · {f === "all" ? tickets.length : counts(f)}
            </button>
          ))}
        </div>
        <div className="max-h-[72dvh] overflow-auto">
          {!list.length ? <div className="flex min-h-52 flex-col items-center justify-center gap-2 p-12 text-muted-foreground"><Inbox className="h-8 w-8" />{t("no_requests")}</div> : (
            <table className="block w-full border-collapse text-start lg:table lg:min-w-[760px]">
              <thead className="sticky top-0 z-10 hidden bg-card text-xs text-muted-foreground lg:table-header-group">
                <tr className="border-b border-border">
                  <th scope="col" className="w-14 px-3 py-2.5 text-center font-medium">#</th>
                  <th scope="col" className="w-24 px-3 py-2.5 text-start font-medium">{t("room")}</th>
                  <th scope="col" className="px-3 py-2.5 text-start font-medium">{t("orders")}</th>
                  {showDept && <th scope="col" className="w-32 px-3 py-2.5 text-start font-medium">{t("departments")}</th>}
                  <th scope="col" className="w-32 px-3 py-2.5 text-start font-medium">{t("total")}</th>
                  <th scope="col" className="w-36 px-3 py-2.5 text-start font-medium"><span className="sr-only">{t("orders")}</span></th>
                </tr>
              </thead>
              <tbody className="block lg:table-row-group">
                {list.map((x, index) => {
                  const g = db.users.find((u) => u.id === x.guestId);
                  const total = ticketTotal(db, x);
                  const unread = x.messages.at(-1)?.from === x.guestId;
                  return (
                    <tr key={x.id} tabIndex={0} onClick={() => setSel(x.id)} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSel(x.id); } }}
                      className={cn("grid grid-cols-2 items-center cursor-pointer border-b border-s-4 border-b-border p-3 transition-colors hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary lg:table-row lg:h-16 lg:p-0", ROW[x.status], sel === x.id && "ring-2 ring-inset ring-primary")}>
                      <td className="hidden px-3 py-2 text-center font-mono text-sm text-muted-foreground lg:table-cell">{index + 1}</td>
                      <td className="block px-2 py-2 lg:table-cell lg:px-3">
                        <span className="mb-1 block text-xs text-muted-foreground lg:hidden">{t("room")}</span><div className="inline-flex min-h-10 min-w-16 items-center justify-center rounded-lg bg-background px-2 text-lg font-semibold leading-none">{x.serviceLocation ?? g?.room ?? "—"}</div>
                      </td>
                      <td className="col-span-2 row-start-2 block min-w-0 px-2 py-2 lg:table-cell lg:max-w-0 lg:px-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 break-words text-sm font-semibold lg:truncate">{summary(x) || "—"}</span>{x.delivery && <small className="w-full text-muted-foreground">{deliveryLabel(lang)} · {deliveryText(x,lang)}</small>}
                          {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary animate-pulse-ring" />}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 truncate text-[11px] text-muted-foreground">
                          <span dir="ltr">#{x.code}</span><span>·</span><span className="truncate">{g?.name} · {g?.lang.toUpperCase()}</span><span>·</span><span className="whitespace-nowrap">{timeAgo(x.createdAt, lang)}</span>
                        </div>
                      </td>
                      {showDept && <td className="col-span-2 block px-2 py-2 text-xs lg:table-cell lg:px-3">{tl(db.depts.find((d) => d.id === x.deptId)?.name)}</td>}
                      <td className="col-start-2 row-start-1 block whitespace-nowrap px-2 py-2 text-end text-sm font-semibold lg:table-cell lg:px-3">{total > 0 ? money(total) : "—"}</td>
                      <td className="col-span-2 block px-2 py-2 lg:table-cell lg:px-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end">
                          {x.status === "new" && <button aria-label={`${t("start")} #${x.code}`} onClick={() => act(x.id, "progress")} className="flex min-h-11 items-center gap-1.5 rounded-full bg-info px-3 text-xs font-semibold text-background">{startIcon(x.deptId,"h-4 w-4")}<span>{t("start")}</span></button>}
                          {x.status === "progress" && <button aria-label={`${t("deliver")} #${x.code}`} onClick={() => act(x.id, "done")} className="flex min-h-11 items-center gap-1.5 rounded-full bg-success px-3 text-xs font-semibold text-background"><Check className="h-4 w-4" /><span>{t("deliver")}</span></button>}
                          {(x.status === "done" || x.status === "cancelled") && <StatusBadge s={x.status} />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <Dialog open={panelActive.current && !!tk} onOpenChange={(open) => !open && panelActive.current && setSel(null)}>
        <DialogContent className="max-h-[88dvh] max-w-2xl overflow-y-auto rounded-2xl">
          {tk && <div className="space-y-5 animate-fade-up" key={tk.id}>
            <div className="flex flex-wrap items-start justify-between gap-3 pe-8">
              <div>
                <DialogTitle className="font-display text-3xl">{t("room")} {tk.serviceLocation ?? db.users.find((u) => u.id === tk.guestId)?.room} <span className="text-base text-muted-foreground" dir="ltr">#{tk.code}</span></DialogTitle>
                <DialogDescription className="mt-1">{db.users.find((u) => u.id === tk.guestId)?.name} · {tl(db.depts.find((d) => d.id === tk.deptId)?.name)}</DialogDescription>
              </div>
              <StatusBadge s={tk.status} />
            </div>
            <div className="rounded-2xl bg-background/50 p-4"><TicketBody tk={tk} /></div>
            <div className="flex flex-wrap gap-2">
              {tk.status === "new" && <button onClick={() => act(tk.id, "progress")} className="rounded-full bg-info px-5 py-2.5 text-sm font-semibold text-background">{t("start")}</button>}
              {tk.status !== "done" && tk.status !== "cancelled" && <button onClick={() => act(tk.id, "done")} className="rounded-full bg-success px-5 py-2.5 text-sm font-semibold text-background">{t("deliver")}</button>}
              {tk.status !== "done" && tk.status !== "cancelled" && <button onClick={() => act(tk.id, "cancelled")} className="rounded-full border border-border px-5 py-2.5 text-sm text-muted-foreground hover:border-destructive hover:text-destructive">{t("cancel")}</button>}
            </div>
            <div><h3 className="mb-3 text-sm uppercase tracking-widest text-muted-foreground">{t("conversation")}</h3><ChatThread tk={tk} presets={STAFF_REPLIES} presetPrefix="s_" /></div>
          </div>}
        </DialogContent>
      </Dialog>

      {/* Blinking corner badge while orders wait */}
      {panelActive.current && mounted && alerts && waiting.length > 0 && !pop && createPortal(
        <button onClick={() => setPopup(waiting[waiting.length - 1]!.id)} className="animate-blink fixed bottom-6 end-6 z-40 flex items-center gap-3 rounded-full bg-warning px-5 py-4 font-semibold text-background shadow-2xl">
          <BellRing className="h-6 w-6" /><span className="font-display text-2xl">{waiting.length}</span><span>{t("waiting_n")}</span>
        </button>, document.body
      )}

      {/* Big new-order popup, readable from across the kitchen */}
      <Dialog open={panelActive.current && !!pop} onOpenChange={(o) => !o && panelActive.current && setPopup(null)}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto rounded-2xl border-2 border-warning p-5 sm:p-8">
          {pop && (() => { const g = db.users.find((u) => u.id === pop.guestId); return (<>
            <div className="flex items-center gap-3 text-warning"><BellRing className="h-8 w-8 animate-blink rounded-full" /><DialogTitle className="font-display text-4xl text-warning">{t("new_order_alert")}</DialogTitle></div>
            <DialogDescription className="text-lg text-muted-foreground">{showDept && tl(db.depts.find((d) => d.id === pop.deptId)?.name) + " · "}{g?.name} · <span dir="ltr">#{pop.code}</span></DialogDescription>
            <div className="my-2 font-display text-4xl leading-none sm:text-6xl">{t("room")} {pop.serviceLocation ?? g?.room}</div>
            <div className="space-y-2 rounded-2xl bg-background/60 p-5 text-2xl">
              {pop.items.map((i) => <div key={i.itemId}><span className="font-bold text-primary">{i.qty}×</span> {tl(db.menu.find((m) => m.id === i.itemId)?.name)}</div>)}
              {pop.presets.map(key => <div key={key}>{tl(ALL_PRESETS[key])}</div>)}
              {pop.pickup && <div className="text-lg text-muted-foreground">{t("pickup_time")}: <span dir="ltr">{pop.pickup}</span></div>}
              {pop.delivery && <p>{deliveryLabel(lang)} · {deliveryText(pop,lang)}</p>}
              {pop.note && <div className="text-lg italic text-muted-foreground">“<TicketText tk={pop}/>”</div>}
            </div>
            <div className="mt-2 flex gap-3">
              <button onClick={() => { act(pop.id, "progress"); setSel(pop.id); setPopup(null); }} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-info py-4 text-lg font-semibold text-background">{startIcon(pop.deptId,"h-6 w-6")}{t("start")}</button>
              <button onClick={() => setPopup(null)} className="rounded-2xl border border-border px-6 py-4 text-muted-foreground hover:text-foreground">{t("later")}</button>
            </div>
          </>); })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
