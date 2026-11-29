import { describe, it, expect } from "vitest";
import { canAccessOrder, canCreateOrder, orderCreator } from "./order-access";
import type { User } from "./seed";
const user = (role: User["role"]): User => ({ id: "alice", name: "Alice", username: "alice", password: "", lang: "fa", role, deptId: "laundry" });
describe("order authorization", () => {
  it("guests cannot order for another guest", () => { expect(canCreateOrder(user("guest"), "bob", "laundry")).toBe(false); expect(canCreateOrder(user("guest"), "alice", "cafe")).toBe(true); });
  it("administrators can order for any guest and department", () => { expect(canCreateOrder(user("admin"), "bob", "cafe")).toBe(true); });
  it("staff can only create in their department", () => { expect(canCreateOrder(user("staff"), "bob", "cafe")).toBe(false); expect(canCreateOrder(user("staff"), "bob", "laundry")).toBe(true); });
  it("supervisors can only create in their department", () => { expect(canCreateOrder(user("department_manager"), "bob", "cafe")).toBe(false); expect(canCreateOrder(user("department_manager"), "bob", "laundry")).toBe(true); });
  it("guests cannot read or message other guests orders", () => { expect(canAccessOrder(user("guest"), { guestId: "bob", deptId: "laundry" })).toBe(false); });
  it("staff cannot read or message other departments", () => { expect(canAccessOrder(user("staff"), { guestId: "bob", deptId: "cafe" })).toBe(false); });
  it("creator identity is derived from authenticated actor", () => { expect(orderCreator(user("staff"))).toEqual({ id: "alice", name: "Alice", role: "staff" }); });
});