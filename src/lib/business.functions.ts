import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { businessSchema, businessOf } from "./business";
export const apiBusinessSave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        token: z.string().min(1).max(10000),
        settings: businessSchema,
        expected: businessSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { installer } = await import("./installation.functions");
    const { sb, user } = await installer(data.token);
    const r = await sb.rpc(
      "hotel_configure_business" as never,
      { p_actor: user.id, p_settings: data.settings, p_expected: data.expected } as never,
    );
    if (r.error) throw Error(r.error.message);
    return { ok: true };
  });
