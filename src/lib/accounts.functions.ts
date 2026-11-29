import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { accountSchema, passwordSchema, accountEmail, usernameSchema } from "./account-rules";
const token=z.string().min(1).max(10000);
export const apiAccountSave=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token,account:accountSchema}).parse(d)).handler(async({data})=>{
  const {accountForToken}=await import("./accounts.server");const actor=await accountForToken(data.token);if(actor?.role!=="admin")throw new Error("Forbidden");
  const {supabaseAdmin:sb}=await import("@/integrations/supabase/client.server");const a=data.account;let id=a.id;let created=false;
  if(id){const managed=await sb.from('hotel_guest_access' as never).select('stay_id').eq('user_id',id).maybeSingle();if(managed.error)throw Error('account_save_failed');if(managed.data)throw Error('این حساب از بخش پذیرش و دسترسی مهمان مدیریت می‌شود.');const {data:old}=await sb.from("profiles").select("username").eq("id",id).single();if(!old || old.username!==a.username)throw new Error("username_immutable");}
  else{if(!a.password)throw new Error("password_required");const {data:r,error}=await sb.auth.admin.createUser({email:accountEmail(a.username),password:a.password,email_confirm:true});if(error || !r.user)throw new Error("account_exists_or_invalid");id=r.user.id;created=true;}
  const {error}=await sb.rpc("hotel_account_save",{p_actor:actor.id,p_id:id,p_username:a.username,p_name:a.name,p_role:a.role,p_dept:a.deptId ?? "",p_room:a.room ?? "",p_language:a.lang,p_active:a.active,p_reset:false});
  if(error){if(created)await sb.auth.admin.deleteUser(id);throw new Error(error.message.includes("last_admin")?"last_admin":"account_save_failed");}
  if(!created && a.password){const {error:e}=await sb.auth.admin.updateUserById(id,{password:a.password});if(e)throw new Error("password_reset_failed");const {error:revoke}=await sb.from("profiles").update({valid_after:new Date().toISOString()}).eq("id",id);if(revoke)throw new Error("session_revoke_failed");}
  return {ok:true};
});
export const apiPasswordChange=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token,current:z.string().min(1).max(128),password:passwordSchema}).parse(d)).handler(async({data})=>{
  const {accountForToken}=await import("./accounts.server");const u=await accountForToken(data.token,true);if(!u)throw new Error("Unauthorized");
  const {supabaseAdmin:sb}=await import("@/integrations/supabase/client.server");const {createClient}=await import("@supabase/supabase-js");const url=process.env["SUPABASE_URL"];const key=process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];if(!url||!key)throw new Error("Auth unavailable");
  const auth=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const headers=new Headers(init?.headers);if(key.startsWith("sb_")&&headers.get("Authorization")===`Bearer ${key}`)headers.delete("Authorization");headers.set("apikey",key);return fetch(input,{...init,headers});}}});
  const managed=await sb.from('hotel_guest_access' as never).select('stay_id').eq('user_id',u.id).maybeSingle();if(managed.error||managed.data)throw Error('برای تغییر رمز اتاق با پذیرش تماس بگیرید.');
  const check=await auth.auth.signInWithPassword({email:accountEmail(u.username),password:data.current});if(check.error)throw new Error("current_password_invalid");
  if(data.current===data.password)throw new Error("password_must_differ");const {error}=await sb.auth.admin.updateUserById(u.id,{password:data.password});if(error)throw new Error("password_change_failed");
  await sb.from("profiles").update({must_change_password:false,valid_after:new Date().toISOString()}).eq("id",u.id);
  await sb.from("hotel_audit").insert({actor_id:u.id,action:"password_changed",entity_id:u.id});await auth.auth.signOut();return {ok:true};
});export const apiAccountDelete=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token,id:z.string().uuid()}).parse(d)).handler(async({data})=>{
  const {accountForToken}=await import("./accounts.server");const actor=await accountForToken(data.token);if(actor?.role!=="admin")throw new Error("Forbidden");
  if(actor.id===data.id)throw new Error("cannot_delete_self");
  const {supabaseAdmin:sb}=await import("@/integrations/supabase/client.server");
  const {data:role}=await sb.from("user_roles").select("role").eq("user_id",data.id).maybeSingle();
  if(role?.role==="admin"){const {count}=await sb.from("user_roles").select("user_id",{count:"exact",head:true}).eq("role","admin");if((count??0)<=1)throw new Error("last_admin");}
  const {error}=await sb.auth.admin.deleteUser(data.id);if(error)throw new Error("account_delete_failed");
  await sb.from("hotel_audit").insert({actor_id:actor.id,action:"account_deleted",entity_id:data.id});return {ok:true};
});
