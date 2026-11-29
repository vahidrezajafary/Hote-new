import {describe,expect,it} from "vitest";
import { LANG_CODES, PERSIAN_INTERFACE } from "./i18n";
const packs=import.meta.glob<{default:Record<string,string>}>("../locales/*.json");
describe("guest interface dictionaries",()=>{
  it("provides a translated label for every key in each non-core locale",async()=>{
    for (const code of LANG_CODES.filter(code=>!["fa","en","ar"].includes(code))) {
      const dict=(await packs[`../locales/${code}.json`]?.())?.default;
      expect(dict,code).toBeDefined();
      expect(Object.keys(PERSIAN_INTERFACE).filter(key=>!dict?.[key]?.trim()),code).toEqual([]);
    }
  });
});
