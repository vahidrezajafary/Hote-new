type ProviderReply={status?:number;data?:{messageIds?:number[];deliveryState?:number|null;[key:string]:unknown};message?:string};
export async function smsRequest(key:string,path:string,body?:unknown):Promise<ProviderReply>{
 const r=await fetch('https://api.sms.ir/v1/'+path,{method:body?'POST':'GET',headers:{'x-api-key':key,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(18000),redirect:'error'});
 const value=await r.json() as ProviderReply;
 if(!r.ok&&typeof value.status!=='number')throw Error('provider_unavailable');
 return value;
}
export async function sendSms(key:string,line:string,phone:string,message:string){
 try{
  const r=await smsRequest(key,'send/bulk',{lineNumber:Number(line),messageText:message,mobiles:[phone],sendDateTime:null});
  const id=r.data?.messageIds?.[0];
  if(r.status===1&&typeof id==='number'&&id>0)return {state:'submitted',provider_id:id,provider_code:r.status};
  // A malformed success is uncertain; never repeat the outbound POST automatically.
  return {state:r.status===1||typeof r.status!=='number'?'unknown':'failed',provider_code:r.status??null};
 }catch{return {state:'unknown',provider_code:null};}
}
