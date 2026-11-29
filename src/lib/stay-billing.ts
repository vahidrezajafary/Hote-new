import type { Stay } from "./accommodation";
import { stayNights } from "./accommodation";
import { marketRules, type Market } from "./market";

type BillingStay = Pick<Stay, "arrival" | "departure"> & Partial<Stay>;
/** Completed stays use persisted actual timestamps; reservations remain estimates. */
export function stayBill(stay: BillingStay, market?: Market) {
  const zone = stay.billing_currency === "TRY" ? "Europe/Istanbul"
    : stay.billing_currency === "IRT" ? "Asia/Tehran" : marketRules(market).timeZone;
  function localDay(value: string | null | undefined, fallback: string) {
    if (!value || !Number.isFinite(Date.parse(value))) return fallback;
    const parts = new Intl.DateTimeFormat("en-CA", {timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(value));
    return ["year","month","day"].map(k=>parts.find(p=>p.type===k)?.value).join("-");
  }
  const actual = stay.status === "checked_out" && !!stay.checked_out_at;
  const arrival = localDay(stay.checked_in_at, stay.arrival);
  const departure = actual ? localDay(stay.checked_out_at, stay.departure) : stay.departure;
  const nights = Math.max(0, stayNights(arrival, departure));
  const total = stay.nightly_rate == null || !Number.isFinite(nights) ? null : nights * stay.nightly_rate;
  const paid = stay.paid_amount ?? 0;
  return {actual, arrival, departure, nights, total, paid,
    due:total == null ? null : Math.max(0,total-paid),
    refund:total == null ? null : Math.max(0,paid-total)};
}
