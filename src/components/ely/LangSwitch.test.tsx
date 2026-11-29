import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LangSwitch } from "./LangSwitch";
const state = vi.hoisted(() => ({ role: "staff", country: "TR", staffLanguage: "tr", lang: "fa", setLang: vi.fn() }));
vi.mock("@/lib/store", () => ({ useStore: () => ({ ready: true, me: { id: "test", role: state.role }, db: { market: { country: state.country, staffLanguage: state.staffLanguage }, languages: {} } }) }));
vi.mock("@/lib/language-settings", () => ({ languageSettings: () => ({ site: ["fa"] }) }));
vi.mock("@/lib/i18n", () => ({ LANGS: [{code:"fa", country:"IR", label:"فارسی"}, {code:"tr", country:"TR", label:"Türkçe"}, {code:"en", country:"GB", label:"English"}], useLang: () => ({ lang: state.lang, t: (key:string) => key, setLang: state.setLang }) }));
beforeEach(() => { localStorage.clear(); state.role="staff"; state.country="TR"; state.staffLanguage="tr"; state.lang="fa"; state.setLang.mockClear(); });
afterEach(cleanup);
describe("operational language", () => {
  it("lets a manager retain Persian on a Turkish installation", () => {
    state.role="admin"; localStorage.setItem("ely_admin_lang_test","fa");
    const {container}=render(<LangSwitch/>);
    expect(state.setLang).not.toHaveBeenCalled();
    expect(container.querySelector('button[data-language-switch]')).not.toBeNull();
  });
  it("ignores unsupported manager preferences", () => {
    state.role="admin";localStorage.setItem("ely_admin_lang_test","en");
    render(<LangSwitch/>);expect(state.setLang).toHaveBeenCalledWith("tr");
  });
  it("uses Turkish installation default even if guests only have Persian", () => {
    render(<LangSwitch/>); expect(state.setLang).toHaveBeenCalledWith("tr");
  });
  it("uses installation language instead of old staff preferences and shows the picker", () => {
    localStorage.setItem("ely_staff_lang_TR","en"); const {container}=render(<LangSwitch/>); expect(state.setLang).toHaveBeenCalledWith("tr"); expect(container.querySelector("button")).not.toBeNull();
  });
  it("remembers English independently for a staff account", () => {
    localStorage.setItem("ely_admin_lang_test","en");
    render(<LangSwitch/>); expect(state.setLang).toHaveBeenCalledWith("en");
  });
  it("keeps guest language restrictions independent", () => {
    state.role="guest"; state.lang="tr"; render(<LangSwitch/>); expect(state.setLang).toHaveBeenCalledWith("fa");
  });
  it("uses the Persian default in Iran", () => {
    state.country="IR"; state.staffLanguage="fa"; state.lang="en"; render(<LangSwitch/>); expect(state.setLang).toHaveBeenCalledWith("fa");
  });
});
