import {supabaseAdmin as typedSb} from '@/integrations/supabase/client.server';
import type {SupabaseClient} from '@supabase/supabase-js';
import {accountForToken} from './accounts.server';
import {seal,unseal} from './secrets.server';
import {authPassword,memorablePin,pinFingerprint} from './guest-pin.server';
import {smsRequest,sendSms} from './sms-provider.server';
import {createHash} from 'node:crypto';
import type {SmsInput,SmsSnapshot} from './sms';
// Handwritten tables are accessed only here; generated database types are untouched.
const sb=typedSb as unknown as SupabaseClient;
async function rpc(name:string,args:Record<string,unknown>){const r=await sb.rpc(name,args);if(r.error)throw Error(r.error.message);return r.data;}
async function settings(){const r=await sb.from('hotel_sms_settings').select('*').eq('id','main').single();if(r.error)throw Error('sms_unavailable');return r.data;}
async function config(){const c=await settings();if(!c.enabled)throw Error('sms_disabled');if(!c.encrypted_key)throw Error('missing_key');return {...c,key:await unseal(c.encrypted_key)};}
async function snapshot(actor:{id:string;role:string}):Promise<SmsSnapshot>{
 const c=await settings();
 const canReceive=await rpc('hotel_accommodation_permission',{p_actor:actor.id,p_manage:true});
 const [logs,access]=await Promise.all([
  sb.from('hotel_sms_logs').select('id,actor_id,kind,stay_id,recipient,state,provider_id,provider_code,delivery_state,created_at,checked_at').order('created_at',{ascending:false}).limit(100),
  canReceive?sb.from('hotel_guest_access').select('stay_id,user_id,username,phone,expires_at,revoked_at,pending_id,lease_until,last_request').order('created_at',{ascending:false}).limit(500):Promise.resolve({data:[],error:null})
 ]);
 if(logs.error||access.error)throw Error('sms_unavailable');
 // Reception sees credential messages only, never admin test destinations.
 const rows=(logs.data??[]).filter(r=>actor.role==='admin'||r.kind==='credentials');
 const ids=[...new Set(rows.map(r=>r.actor_id))];
 const names=ids.length?await sb.from('profiles').select('id,display_name').in('id',ids):{data:[]};
 return {canManage:actor.role==='admin',canReceive:!!canReceive,settings:{enabled:c.enabled,hasKey:!!c.encrypted_key,line:c.line,guestUrl:c.guest_url,checkoutTime:c.checkout_time.slice(0,5)},logs:rows.map(({actor_id,...r})=>({...r,actor_name:names.data?.find(p=>p.id===actor_id)?.display_name??'—'})),access:access.data??[]};
}
async function deliver(actor:string,id:string,phone:string,kind:'test'|'credentials',stay:string|null,message:string){
 const c=await config();
 const claim=await rpc('hotel_sms_claim',{p_actor:actor,p_id:id,p_kind:kind,p_stay:stay,p_phone:phone,p_hash:createHash('sha256').update(phone).digest('hex')});
 if(claim){
  const result=await sendSms(c.key,c.line,phone,message);
  const saved=await sb.from('hotel_sms_logs').update(result).eq('id',id).eq('state','sending');
  if(saved.error)throw Error('sms_status_unavailable');
 }
 const log=await sb.from('hotel_sms_logs').select('id,state,provider_id,provider_code').eq('id',id).single();
 if(log.error)throw Error('sms_status_unavailable');return log.data;
}
async function issue(actor:string,stay:string,request:string,phone:string,manual=false){
 const c=manual?null:await config();const prefix=manual?'hotel_manual_issue_':'hotel_guest_issue_';const lease=crypto.randomUUID();let a:any;
 for(let n=0;n<32;n++){
  const pin=memorablePin();
  try{a=await rpc(prefix+'begin',{p_actor:actor,p_stay:stay,p_request:request,p_lease:lease,p_phone:phone,p_secret:await seal(pin),p_fingerprint:pinFingerprint(pin)});break;}
  catch(e){if(!(e instanceof Error)||!e.message.includes('pin_collision'))throw e;}
 }
 if(!a)throw Error('operation_busy');if(a.done)return {ok:true};
 try{
  const pin=await unseal(a.pending_secret);let id=a.auth_id;
  if(!id){
   const created=await sb.auth.admin.createUser({email:a.username+'@accounts.hotel.internal',password:authPassword(stay,pin),email_confirm:true,user_metadata:{ely_stay:stay}});
   if(created.error||!created.data.user)throw Error('auth_unavailable');id=created.data.user.id;
  }else{
   const updated=await sb.auth.admin.updateUserById(id,{password:authPassword(stay,pin)});
   if(updated.error)throw Error('auth_unavailable');
  }
  const args={p_actor:actor,p_stay:stay,p_request:request,p_lease:lease,p_user:id};
  const info=await rpc(prefix+'finish',{...args,p_complete:false});
  if(manual){await rpc(prefix+'finish',{...args,p_complete:true});return {username:info.username,pin,expiresAt:info.expires_at};}
  const expiry=new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',dateStyle:'short',timeStyle:'short'}).format(new Date(info.expires_at));
  const message=`خوش آمدید\nورود به خدمات اقامت:\n${c!.guest_url}/login\nنام کاربری (اتاق): ${info.username}\nرمز: ${pin}\nاعتبار تا: ${expiry}\nاین رمز شخصی است. با خروج از اقامت غیرفعال می‌شود.`;
  const log=await deliver(actor,request,phone,'credentials',stay,message);
  if(log.state==='sending')throw Error('operation_busy');
  await rpc(prefix+'finish',{...args,p_complete:true});
  return {ok:true,log,username:info.username,expiresAt:info.expires_at};
 }finally{
  // Release only this worker's lease. The encrypted pending PIN survives recoverable failures.
  await sb.from('hotel_guest_access').update({lease_id:null,lease_until:null}).eq('stay_id',stay).eq('lease_id',lease);
 }
}
export async function handleSms(token:string,input:SmsInput):Promise<any>{
 const actor=await accountForToken(token);if(!actor)throw Error('Forbidden');
 if(input.action==='desk'||input.action==='hours'||input.action==='done'||input.action==='note')return rpc('hotel_reception_desk',{actor:actor.id,op:input.action,data:input});
 if(input.action==='manual')return issue(actor.id,input.stayId,input.requestId,'',true);
 if(!await rpc('hotel_sms_permission',{p_actor:actor.id,p_admin:['save','test','credit'].includes(input.action)}))throw Error('Forbidden');
 if(input.action==='load')return snapshot(actor);
 if(input.action==='save'){
  const old=await settings();const s=input.settings;
  if(s.enabled&&!s.key&&!old.encrypted_key)throw Error('missing_key');
  const result=await sb.from('hotel_sms_settings').update({enabled:s.enabled,line:s.line,guest_url:s.guestUrl,checkout_time:s.checkoutTime,updated_at:new Date().toISOString(),...(s.key?{encrypted_key:await seal(s.key)}:{})}).eq('id','main');
  if(result.error)throw Error('settings_save_failed');
  await sb.from('hotel_audit').insert({actor_id:actor.id,action:'sms_settings_saved',entity_id:'main',details:{keyChanged:!!s.key,enabled:s.enabled}});
  return {ok:true};
 }
 if(input.action==='credit'){
  const c=await config();try{const r=await smsRequest(c.key,'credit');return {ok:r.status===1,credit:r.status===1&&typeof r.data==='number'?r.data:null,code:r.status??null};}catch{throw Error('provider_unavailable');}
 }
 if(input.action==='test')return {ok:true,log:await deliver(actor.id,input.requestId,input.phone,'test',null,'ELY — پیام آزمایشی اتصال سامانه هتل به پیامک. این پیام شامل رمز عبور نیست.')};
 if(input.action==='check'){
  const r=await sb.from('hotel_sms_logs').select('*').eq('id',input.id).single();
  if(r.error||(!r.data||actor.role!=='admin'&&r.data.kind!=='credentials'))throw Error('Forbidden');
  if(r.data.state==='sending'&&Date.now()-Date.parse(r.data.created_at)>45000)await sb.from('hotel_sms_logs').update({state:'unknown'}).eq('id',input.id).eq('state','sending');
  if(!r.data.provider_id)return {ok:true};
  const c=await config();let reply;try{reply=await smsRequest(c.key,'send/'+r.data.provider_id);}catch{throw Error('provider_unavailable');}
  if(reply.status!==1)throw Error('provider_unavailable');
  // Keep the provider's raw delivery code; acceptance is not proof of handset delivery.
  const result=await sb.from('hotel_sms_logs').update({delivery_state:typeof reply.data?.deliveryState==='number'?reply.data.deliveryState:null,checked_at:new Date().toISOString()}).eq('id',input.id);
  if(result.error)throw Error('sms_status_unavailable');return {ok:true};
 }
 if(input.action==='revoke'){await rpc('hotel_guest_access_revoke',{p_actor:actor.id,p_stay:input.stayId});return {ok:true};}
 if(input.action==='create'){
  await config();
  const {action,requestId,...form}=input;
  const stay=await rpc('hotel_guest_quick_checkin',{p_actor:actor.id,p_request:requestId,p_data:form});
  return issue(actor.id,stay,requestId,input.phone);
 }
 return issue(actor.id,input.stayId,input.requestId,input.phone);
}
