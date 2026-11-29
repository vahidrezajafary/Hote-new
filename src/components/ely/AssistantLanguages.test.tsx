import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ASSISTANT } from "@/lib/assistant-settings";
import { AssistantLanguages } from "./AssistantLanguages";
vi.mock("@/lib/store", () => ({ useStore: () => ({ db: { assistant: { ...DEFAULT_ASSISTANT, flags: { ...DEFAULT_ASSISTANT.flags, fa: "IR", en: "US" } } } }) }));
vi.mock("@/lib/i18n", () => ({ useLang: () => ({ lang: "en" }) }));
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("active conversation flag", () => {
  it("holds Persian across rotation intervals, switches to configured English flag, then resumes idle rotation", () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<AssistantLanguages compact activeLanguage="fa" />);
    const label = () => container.querySelector("svg")?.getAttribute("aria-label");
    expect(label()).toBe("Iran");
    act(() => vi.advanceTimersByTime(9000));
    expect(label()).toBe("Iran");
    rerender(<AssistantLanguages compact activeLanguage="en" />);
    expect(label()).toBe("United States");
    act(() => vi.advanceTimersByTime(6000));
    expect(label()).toBe("United States");
    rerender(<AssistantLanguages compact />);
    expect(label()).toBe("Iran");
    act(() => vi.advanceTimersByTime(3000));
    expect(label()).toBe("Saudi Arabia");
  });
});