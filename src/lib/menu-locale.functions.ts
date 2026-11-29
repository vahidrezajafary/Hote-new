import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const apiMenuLocale = createServerFn({method:"GET"})
  .inputValidator((d: unknown) => z.object({lang:z.string().regex(/^[a-z]{2}$/)}).parse(d))
  .handler(async ({data}):Promise<Record<string,string>> => {
    const {readFile} = await import("node:fs/promises");
    const {join} = await import("node:path");
    const words: Record<string,string> = {};
    const dirs = ["public/menu-locales",".output/public/menu-locales",process.env["ELY_MENU_LOCALES"]].filter((p):p is string => !!p);
    for (const dir of dirs) {
      try { Object.assign(words, JSON.parse(await readFile(join(dir,data.lang+".json"),"utf8"))); } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    return words;
  });
