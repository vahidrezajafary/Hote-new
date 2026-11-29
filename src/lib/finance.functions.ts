import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { financeSchema, type FinanceData } from "./finance";
export const apiFinanceLoad=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token:z.string().min(1).max(10000)}).parse(d)).handler(async({data}):Promise<FinanceData>=>{
  const {accountForToken}=await import("./accounts.server");const u=await accountForToken(data.token);if(!u || !["admin","department_manager"].includes(u.role))throw new Error("Forbidden");
  const {supabaseAdmin:sb}=await import("@/integrations/supabase/client.server");
  const result=await sb.rpc("hotel_finance_snapshot" as never,{p_actor:u.id} as never) as unknown as {data:FinanceData|null;error:unknown};
  if(result.error||!result.data)throw new Error("finance_unavailable");
  const snapshot=result.data as unknown as FinanceData;
  if(!Array.isArray(snapshot.orders)||!Array.isArray(snapshot.payments)||!Array.isArray(snapshot.shifts))throw new Error("finance_unavailable");
  return snapshot;
});
export const apiFinanceAction=createServerFn({method:"POST"}).inputValidator((d:unknown)=>financeSchema.parse(d)).handler(async({data})=>{
  const {accountForToken}=await import("./accounts.server");const u=await accountForToken(data.token);if(!u || !["admin","department_manager"].includes(u.role))throw new Error("Forbidden");
  const {supabaseAdmin:sb}=await import("@/integrations/supabase/client.server");const {data:r,error}=await sb.rpc("hotel_finance_action",{p_actor:u.id,p_action:data.action,p_data:data.data});if(error)throw new Error(error.message);return {ok:true,result:r};
});