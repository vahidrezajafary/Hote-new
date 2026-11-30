import { z } from "zod";
import type { Market } from "./market";
import { marketRules } from "./market";
export const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(s + "T12:00:00Z");
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
  });
export function addDays(day: string, count: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}
export function businessToday(market?: Market) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: marketRules(market).timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"].map((k) => parts.find((p) => p.type === k)?.value).join("-");
}
export function stayNights(a: string, b: string) {
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
}
export type Room = {
  id: string;
  number: string;
  floor: string;
  room_type: string;
  capacity: number;
  condition: "ready" | "dirty" | "maintenance";
  active: boolean;
  note: string;
  version: number;
  occupied: boolean;
  currentDeparture?: string;
  reservedToday?: boolean;
};
export type Stay = {
  id: string;
  code: number;
  room_id: string;
  guest_name: string;
  nationality?: string | null;
  document_type?: "passport" | "id_card" | null;
  document_number?: string | null;
  guest_language?: string | null;
  phone: string;
  party_size: number;
  arrival: string;
  departure: string;
  status: "reserved" | "checked_in" | "checked_out" | "cancelled" | "no_show";
  checked_in_at: string | null;
  checked_out_at: string | null;
  note: string;
  version: number;
  created_at: string;
  nightly_rate?: number | null;
  paid_amount?: number;
  billing_currency?: "TRY" | "IRT" | null;
};
export function roomOccupancyTone(room: Room, stays: Stay[], today: string) {
  const current = stays.find(s => s.room_id === room.id && s.status === "checked_in");
  const departure = room.currentDeparture ?? current?.departure;
  if (current || room.occupied) {
    const days = departure ? stayNights(today,departure) : 0;
    return days === 1 ? "blue" : days === 2 ? "purple" : "red";
  }
  const reserved = room.reservedToday ?? stays.some(s => s.room_id === room.id && s.status === "reserved" && s.arrival <= today && s.departure > today);
  return !room.active || room.condition === "maintenance" || reserved ? "gray" : "green";
}
export type Allocation = {
  id: string;
  stay_id: string;
  room_id: string;
  starts_on: string;
  ends_on: string;
  state: "reserved" | "in_house" | "closed" | "released";
};
export type HousekeepingTask = {
  id: string;
  room_id: string;
  status: "pending" | "in_progress" | "done" | "cancelled";
  assigned_to: string | null;
  note: string;
  version: number;
  created_at: string;
  finished_at: string | null;
};
export type AccommodationData = {
  canManage: boolean;
  canClean: boolean;
  today: string;
  rooms: Room[];
  stays: Stay[];
  allocations: Allocation[];
  tasks: HousekeepingTask[];
  cleaners: { id: string; name: string }[];
  daily: { day: string; reserved: number; occupied: number; capacity: number }[];
  events: {
    id: string;
    action: string;
    created_at: string;
    actor_name: string;
    entity_id: string;
  }[];
  summary: {
    arrivals: number;
    departures: number;
    inHouse: number;
    overdue: number;
    ready: number;
    dirty: number;
    maintenance: number;
    cancelled: number;
    noShow: number;
  };
};
export const accommodationInput = z.object({
  token: z.string().min(1).max(10000),
  requestId: z.string().uuid(),
  action: z.enum([
    "save_room",
    "save_stay",
    "save_billing",
    "check_in",
    "check_out",
    "cancel",
    "no_show",
    "move",
    "extend",
    "ready",
    "request_clean",
    "assign_task",
    "start_task",
    "finish_task",
  ]),
  data: z.record(z.string(), z.unknown()).refine((v) => JSON.stringify(v).length <= 12000),
});

export type AccommodationAction = z.infer<typeof accommodationInput>["action"];
