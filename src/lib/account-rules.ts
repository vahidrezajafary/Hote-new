import { z } from "zod";
import { LANG_CODES } from "./i18n";
export const roleSchema = z.enum(["admin", "department_manager", "staff", "guest"]);
export const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,50}$/);
export const passwordSchema = z.string().min(6).max(128);
export const accountSchema = z.object({ id: z.string().uuid().optional(), username: usernameSchema, name: z.string().trim().min(1).max(100), role: roleSchema, deptId: z.string().max(64).optional(), room: z.string().trim().max(30).optional(), lang: z.enum(LANG_CODES), active: z.boolean(), password: passwordSchema.optional() }).superRefine((a, ctx) => {
  if (!a.id && !a.password) ctx.addIssue({ code: "custom", message: "password_required" });
  if (["staff","department_manager"].includes(a.role) && !a.deptId) ctx.addIssue({ code: "custom", message: "department_required" });
  if (a.role === "guest" && !a.room) ctx.addIssue({ code: "custom", message: "room_required" });
});
export type AccountInput = z.infer<typeof accountSchema>;
export const accountEmail = (username: string) => `${usernameSchema.parse(username)}@accounts.hotel.internal`;