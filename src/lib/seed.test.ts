import { describe, expect, it } from "vitest";
import { makeSeed } from "./seed";

describe("temporary rice menu prices", () => {
  it("prices extra plain rice at 350,000 toman", () => {
    expect(makeSeed().menu.find((item) => item.id === "m13")?.price).toBe(350000);
  });
  it("prices dill rice at 450,000 toman", () => {
    expect(makeSeed().menu.find((item) => item.id === "m14")?.price).toBe(450000);
  });
});