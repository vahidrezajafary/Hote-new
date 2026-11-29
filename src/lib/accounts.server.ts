import type { User } from "./seed";
import { accountEmail } from "./account-rules";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function accountForToken(token: unknown, _allowPasswordChange = false): Promise<User | null> {
  if (typeof token !== "string" || token.length > 10000) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: p } = await supabaseAdmin.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  const { data: r } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle();
  if (!p?.active || !r) return null;
  let managedStay=false;
  if(r.role==='guest') { const access=await supabaseAdmin.rpc('hotel_guest_access_valid' as never,{p_user:p.id} as never);if(access.error||access.data!==true)return null;const managed=await supabaseAdmin.from('hotel_guest_access' as never).select('stay_id').eq('user_id',p.id).maybeSingle();if(managed.error)return null;managedStay=!!managed.data; }
  try { const claims = JSON.parse(atob(token.split(".")[1]?.replace(/-/g,"+").replace(/_/g,"/") ?? "")); const issued=Number(claims.iat)*1000;const validAfter=new Date(p.valid_after).getTime();if (!Number.isFinite(issued) || !Number.isFinite(validAfter) || issued < validAfter) return null; } catch { return null; }
  if (!["admin","department_manager","staff","guest"].includes(r.role)) return null;
  return { managedStay,id:p.id,username:managedStay?(p.room??p.username):p.username,name:p.display_name,password:"",role:r.role as User["role"],lang:p.language as User["lang"],deptId:p.dept_id ?? undefined,room:p.room ?? undefined,active:p.active,mustChangePassword:false };
}
export async function bootstrapOwner(password: string) {
  const { data: role } = await supabaseAdmin.from("user_roles").select("user_id").eq("role","admin").limit(1);
  if (role?.length) return;
  const email = accountEmail("vahid");
  const { data, error } = await supabaseAdmin.auth.admin.createUser({ email,password,email_confirm:true });
  if (error || !data.user) throw new Error("Owner provisioning requires verification");
  const id=data.user.id;
  const { error: pe } = await supabaseAdmin.from("profiles").insert({id,username:"vahid",display_name:"Vahid",language:"fa"});
  if (pe) { await supabaseAdmin.auth.admin.deleteUser(id); throw new Error("Owner provisioning failed"); }
  const { error: re } = await supabaseAdmin.from("user_roles").insert({user_id:id,role:"admin"});
  if (re) throw new Error("Owner role provisioning failed");
  // Only this freshly provisioned first owner receives installation access.
  // Normal account creation must never grant the installer ACL.
  const acl = await supabaseAdmin.from("app_config").upsert({id:"installation_acl",data:{userIds:[id]}}, {onConflict:"id",ignoreDuplicates:true});
  if (acl.error) throw new Error("Owner installation provisioning failed");
  await supabaseAdmin.from("hotel_audit").insert({actor_id:id,action:"owner_provisioned",entity_id:id});
}
export async function visibleAccounts(viewer: User | null): Promise<User[]> {
  if (!viewer) return [];
  const { data: ps } = await supabaseAdmin.from("profiles").select("*");
  const { data: rs } = await supabaseAdmin.from("user_roles").select("*");
  const { data: archive } = await supabaseAdmin.from("hotel_identity_archive").select("*");
  const linked=await supabaseAdmin.from('hotel_guest_access' as never).select('user_id,revoked_at,expires_at');
  const access=(linked.data??[]) as {user_id:string;revoked_at:string|null;expires_at:string}[];
  const all:User[]=(ps ?? []).map(p=>({id:p.id,username:p.username,name:p.display_name,password:"",role:(rs?.find(r=>r.user_id===p.id)?.role ?? "guest") as User["role"],deptId:p.dept_id ?? undefined,room:p.room ?? undefined,lang:p.language as User["lang"],active:p.active,mustChangePassword:false}));
  const legacy:User[]=(archive ?? []).map(p=>({id:p.legacy_id,username:"",name:p.display_name,password:"",role:p.role as User["role"],deptId:p.dept_id ?? undefined,room:p.room ?? undefined,lang:"fa",active:false}));
  if(viewer.role==="admin") return [...all.map(u=>{const a=access.find(a=>a.user_id===u.id);return a?{...u,managedStay:true,username:u.room??u.username,active:!!u.active&&!a.revoked_at&&Date.parse(a.expires_at)>Date.now()}:u;}),...legacy];
  if(viewer.role==="guest") return [viewer,...all.filter(u=>u.role!=="guest").map(u=>({...u,username:"",deptId:undefined}))];
  const {data: ids}=await supabaseAdmin.rpc("hotel_guest_privacy_ids",{p_viewer:viewer.id});
  const guests=new Set(ids ?? []);
  return [...all,...legacy].filter(u=>u.id===viewer.id || (u.role==="guest"&&guests.has(u.id)) || u.deptId===viewer.deptId).map(u=>({...u,username:u.id===viewer.id?u.username:""}));
}
