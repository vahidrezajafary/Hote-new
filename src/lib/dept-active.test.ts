import { describe, expect, it } from "vitest";
import { deptActive } from "./seed";

describe("department visibility", () => {
  it("shows departments that were never switched off", () => expect(deptActive({})).toBe(true));
  it("hides a department the administrator switched off", () => expect(deptActive({ active: false })).toBe(false));
  it("treats a missing department as hidden", () => expect(deptActive(undefined)).toBe(false));
});
