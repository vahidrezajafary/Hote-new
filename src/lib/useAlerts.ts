import {deliveryText,deliveryLabel} from "./delivery";
import { useEffect, useRef, useState } from "react";
import type { Ticket, User } from "./seed";

function beep() {
  try {
    const ctx = new AudioContext();
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      const t0 = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      o.start(t0); o.stop(t0 + 0.32);
    });
  } catch {}
}

/** Sound + desktop notification when new tickets or guest messages arrive. */
export function useAlerts(tickets: Ticket[], users: User[], ready: boolean, labels: { lang:string; req: string; msg: string }) {
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const prev = useRef<Map<string, number> | null>(null);
  useEffect(() => { setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);
  useEffect(() => {
    if (!ready) return;
    const snap = new Map(tickets.map((t) => [t.id, t.messages.length]));
    if (prev.current) {
      for (const t of tickets) {
        const before = prev.current.get(t.id);
        const guest = users.find((u) => u.id === t.guestId);
        let body: string | null = null; let title = "";
        if (before === undefined) { title = labels.req; body = `${guest?.name ?? ""} · Room ${guest?.room ?? ""} · #${t.code}`; if(t.delivery) body+=" · "+deliveryLabel(labels.lang)+": "+deliveryText(t,labels.lang); }
        else if (t.messages.length > before) {
          const last = t.messages[t.messages.length - 1];
          if (last && last.from === t.guestId) { title = labels.msg; body = `${guest?.name ?? ""}: ${last.text}`; }
        }
        if (body) {
          beep();
          if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(title, { body, tag: t.id + t.messages.length });
        }
      }
    }
    prev.current = snap;
  }, [tickets, users, ready, labels.req, labels.msg, labels.lang]);
  const request = async () => { if (typeof Notification === "undefined") return; setPerm(await Notification.requestPermission()); beep(); };
  return { perm, request };
}
