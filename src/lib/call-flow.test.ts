import { describe, expect, it } from "vitest";
import { canStartCallAudio } from "./call-flow";
import type { VoiceCall } from "./voice";

const call: VoiceCall = { id: "call", ticketId: "ticket", deptId: "laundry", guestId: "guest", staffId: "staff", guestLang: "en", staffLang: "fa", status: "active", guestSignal: {}, staffSignal: {} };
describe("single acceptance call flow", () => {
  it("starts guest audio after staff acceptance without another guest action", () => {
    expect(canStartCallAudio(call, "guest")).toBe(true);
    expect(canStartCallAudio({ ...call, status: "ringing" }, "guest")).toBe(false);
  });
  it("starts accepting staff audio but never another staff member's audio", () => {
    expect(canStartCallAudio(call, "staff")).toBe(true);
    expect(canStartCallAudio(call, "other-staff")).toBe(false);
  });
  it("never restarts audio for ended or rejected calls", () => {
    expect(canStartCallAudio({ ...call, status: "ended" }, "guest")).toBe(false);
    expect(canStartCallAudio({ ...call, status: "rejected" }, "staff")).toBe(false);
  });
});