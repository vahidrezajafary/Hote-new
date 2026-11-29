import { describe, it, expect } from "vitest";
import { setupCode, connectionSchema } from "./print-rules";
import {
  printServerUrl,
  connectionOnline,
  relayBody,
  shellQuote,
  powershellQuote,
} from "./print-rules";
describe("print connection boundaries", () => {
  it("packs only origin and short lived pairing code for the native installer", () => {
    const packed = setupCode("https://hotel.example.com/", "test-short-lived-code");
    expect(JSON.parse(atob(packed.slice(5)))).toEqual({
      url: "https://hotel.example.com",
      code: "test-short-lived-code",
    });
    expect(packed.startsWith("ELY2:")).toBe(true);
    expect(
      connectionSchema.safeParse({ mode: "cloud", url: "http://localhost:8080" }).success,
    ).toBe(false);
    expect(
      connectionSchema.safeParse({ mode: "local", url: "http://localhost:8080" }).success,
    ).toBe(true);
  });
  it("requires a trusted origin and permits local testing", () => {
    expect(printServerUrl("https://hotel.example.com/")).toBe("https://hotel.example.com");
    expect(printServerUrl("http://localhost:8082")).toBe("http://localhost:8082");
    for (const url of [
      "http://hotel.example.com",
      "https://user:password@example.com",
      "https://example.com/path",
      "https://example.com/?key=x",
      "file:///tmp",
    ])
      expect(() => printServerUrl(url)).toThrow();
  });
  it("expires heartbeat using server time and elapsed time", () => {
    expect(connectionOnline("2026-11-23T00:00:00Z", "2026-11-23T00:00:20Z", 9999)).toBe(true);
    expect(connectionOnline("2026-11-23T00:00:00Z", "2026-11-23T00:00:20Z", 10000)).toBe(false);
    expect(connectionOnline(null, "2026-11-23T00:00:00Z")).toBe(false);
  });
  it("requires protocol and lease ownership, rejects physical success claims", () => {
    expect(relayBody.safeParse({ action: "poll", printers: [] }).success).toBe(false);
    expect(
      relayBody.safeParse({ action: "result", jobId: crypto.randomUUID(), status: "printed" })
        .success,
    ).toBe(false);
    expect(
      relayBody.safeParse({
        action: "result",
        jobId: crypto.randomUUID(),
        leaseId: crypto.randomUUID(),
        status: "submitted",
      }).success,
    ).toBe(true);
  });
  it("quotes shell metacharacters as data", () => {
    expect(powershellQuote("a'b$(secret)")).toBe("'a''b$(secret)'");
    expect(shellQuote("a'b")).toBe("'a'\"'\"'b'");
  });
});
