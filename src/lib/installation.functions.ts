import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { marketOf, marketSchema } from "./market";
const token = z.string().min(1).max(10000);
export async function installer(t:string){
 const {accountForToken}=await import("./accounts.server");
 const user=await accountForToken(t);
 if(!user || user.role!=="admin")throw new Error("Forbidden");
 const {supabaseAdmin:sb}=await import("@/integrations/supabase/client.server");
 const acl=await sb.from("app_config").select("data").eq("id","installation_acl").maybeSingle();
 const parsed=z.object({userIds:z.array(z.string().uuid())}).safeParse(acl.data?.data);
 if(acl.error || !parsed.success || !parsed.data.userIds.includes(user.id))throw new Error("Forbidden");
 return {user,sb};
}
export const apiInstallationLoad=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token}).parse(d)).handler(async({data})=>{
 const {sb}=await installer(data.token);
 const [cfg,tickets,shifts,stays]=await Promise.all([sb.from("app_config").select("data").eq("id","installation").maybeSingle(),sb.from("tickets").select("id",{count:"exact",head:true}),sb.from("hotel_shifts").select("id",{count:"exact",head:true}),sb.from("hotel_stays" as never).select("id",{count:"exact",head:true})]);
 if(cfg.error||tickets.error||shifts.error||stays.error)throw new Error("installation_unavailable");
 return {market:marketOf(cfg.data?.data),locked:Boolean(tickets.count||shifts.count||stays.count)};
});
export const apiInstallationSave=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token,market:marketSchema,reprice:z.boolean()}).parse(d)).handler(async({data})=>{
 const {sb,user}=await installer(data.token);
 const r=await sb.rpc("hotel_configure_market" as never,{p_actor:user.id,p_settings:data.market,p_reprice:data.reprice} as never);
 if(r.error)throw new Error(r.error.message);
 return {ok:true};
});
