import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, ClipboardList } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { GUEST_REPLIES } from "@/lib/seed";
import { timeAgo } from "@/lib/tickets";
import { BackLink, ChatThread, StatusBadge, StatusTrack, TicketBody } from "@/components/ely/panel";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/guest/requests")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("My requests", "Track hotel orders and communicate with staff in your language.", loaderData?.name), component: Requests });

function Requests() {
  const { t, tl, lang } = useLang(); const { db } = useStore(); const { user } = useAuth();
  const mine = db.tickets.filter((x) => x.guestId === user?.id);
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const cur = open === undefined ? mine[0]?.id : open;
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to="/guest" label={t("nav_home")} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">{t("my_requests")}</h1>
      {!mine.length && <div className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center text-muted-foreground"><ClipboardList className="h-9 w-9" /><p>{t("no_requests")}</p></div>}
      <div className="mt-8 space-y-4">
        {mine.map((tk) => { const isOpen = cur === tk.id; return (
          <div key={tk.id} className={cn("guest-request-surface overflow-hidden rounded-2xl border bg-card transition-colors", isOpen ? "border-primary/40 shadow-sm" : "border-border")}>
            <button aria-expanded={isOpen} aria-controls={`request-${tk.id}`} onClick={() => setOpen(isOpen ? null : tk.id)} className="flex w-full items-center justify-between gap-3 p-5 text-start">
              <div>
                <div className="flex items-center gap-2"><span className="text-lg font-semibold">{tl(db.depts.find((d) => d.id === tk.deptId)?.name)}</span><span className="text-xs text-muted-foreground" dir="ltr">#{tk.code}</span></div>
                <div className="text-xs text-muted-foreground">{timeAgo(tk.createdAt, lang)}</div>
              </div>
              <div className="flex items-center gap-3"><StatusBadge s={tk.status} /><ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} /></div>
            </button>
            {isOpen && (
              <div id={`request-${tk.id}`} className="space-y-5 border-t border-border p-5">
                <StatusTrack s={tk.status} />
                <TicketBody tk={tk} />
                <div><h3 className="mb-3 text-sm font-semibold text-muted-foreground">{t("conversation")}</h3><ChatThread tk={tk} presets={GUEST_REPLIES} presetPrefix="g_" /></div>
              </div>
            )}
          </div>
        ); })}
      </div>
    </div>
  );
}
