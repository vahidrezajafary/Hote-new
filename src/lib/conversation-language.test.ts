import { describe, expect, it } from "vitest";
import { detectConversationLanguage } from "./conversation-language";
describe("conversation flag language", () => {
  it("switches to Persian from English speech", () => { expect(detectConversationLanguage("لطفاً یک چای برای من بیارید", "en")).toBe("fa"); });
  it("switches to English from Persian speech", () => { expect(detectConversationLanguage("Can you bring me a coffee please?", "fa")).toBe("en"); });
  it("switches to Arabic from Persian speech", () => { expect(detectConversationLanguage("مرحبا أريد قهوة من فضلك", "fa")).toBe("ar"); });
  it("keeps the active flag on silence and ambiguous fragments", () => { expect(detectConversationLanguage("... 123", "fa")).toBe("fa"); expect(detectConversationLanguage("سلام", "fa")).toBe("fa"); });
});