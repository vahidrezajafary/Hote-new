import { businessOf, type ModuleKey } from './business';
export async function loadBusiness(sb:any){const r=await sb.from('app_config').select('data').eq('id','installation_business').maybeSingle();if(r.error)throw Error('business_unavailable');return businessOf(r.data?.data);}
export async function requireBusinessModule(sb:any,key:ModuleKey){const b=await loadBusiness(sb);if(!b.modules.includes(key))throw Error('module_disabled');return b;}
