import type { User, Ticket } from "./seed";
export function canAccessOrder(actor: User, ticket: Pick<Ticket, "guestId" | "deptId">) {
  return actor.role === "admin" || (actor.role === "guest" ? ticket.guestId === actor.id : Boolean(actor.deptId) && ticket.deptId === actor.deptId);
}
export function canCreateOrder(actor: User, guestId: string, deptId: string) {
  return actor.role === "guest" ? guestId === actor.id : actor.role === "admin" || Boolean(actor.deptId) && actor.deptId === deptId;
}
export function orderCreator(actor: User) {
  return { id: actor.id, name: actor.name, role: actor.role };
}