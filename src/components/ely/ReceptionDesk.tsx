import {useCallback,useEffect,useRef,useState} from 'react';
import {useStore} from '@/lib/store';
import {useLang} from '@/lib/i18n';
import {marketRules} from '@/lib/market';
import {Button} from '@/components/ui/button';
import {toast} from 'sonner';
import {smsError,type SmsInput} from '@/lib/sms';

function useWords(){
 const {lang}=useLang();
 return (fa:string,tr:string,en:string)=>lang==='fa'?fa:lang==='tr'?tr:en;
}
export function ManualAccess({stay}:{stay:string}){
 const {sms}=useStore(), l=useWords(), [result,setResult]=useState<{username:string;pin:string}|null>(null),[busy,setBusy]=useState(false);
 const request=useRef(crypto.randomUUID());
 async function issue(){
  setBusy(true);
  try{const data=await sms({action:'manual',stayId:stay,requestId:request.current});setResult(data);request.current=crypto.randomUUID();}
  catch(e){toast.error(smsError(e));}finally{setBusy(false);}
 }
 return <section className="rounded-xl border p-3">{result?.pin?<p>{l('نام کاربری','Kullanıcı adı','Username')} <b dir="ltr">{result.username}</b> · {l('رمز مهمان','Misafir şifresi','Guest PIN')} <b dir="ltr">{result.pin}</b></p>:<Button disabled={busy} onClick={issue}>{l('صدور رمز جدید اتاق بدون پیامک','SMS olmadan yeni oda şifresi oluştur','Issue new room PIN without SMS')}</Button>}</section>;
}
type Desk={arrival:string;departure:string;overdue:{id:string;room:string;date:string}[];notes:{id:string;room:string|null;body:string;due:string;dueNow:boolean}[]};
export function ReceptionDesk({mode,rooms=[]}:{mode:'alerts'|'notes'|'hours';rooms?:{id:string;number:string}[]}){
 const {sms,db}=useStore(),{lang}=useLang(),l=useWords(),[data,setData]=useState<Desk|null>(null),[error,setError]=useState(false);
 const [arrival,setArrival]=useState(''),[departure,setDeparture]=useState(''),[body,setBody]=useState(''),[due,setDue]=useState(''),[room,setRoom]=useState(''),[busy,setBusy]=useState(false);
 const current=useRef(sms);current.current=sms;
 const load=useCallback(async()=>current.current({action:'desk'}) as Promise<Desk>,[]);
 useEffect(()=>{let alive=true;async function refresh(){try{const d=await load();if(alive){setData(d);setError(false);}}catch{if(alive)setError(true);}}
 void refresh();const id=setInterval(refresh,30000);return()=>{alive=false;clearInterval(id);};},[load]);
 const seen=useRef(new Set<string>());
 useEffect(()=>{if(mode!=='alerts'||!data)return;
 for(const item of [...data.overdue.map(x=>({key:x.id+x.date+data.departure,msg:l('مهلت خروج اتاق گذشته','Çıkış saati geçti','Checkout overdue')+' · '+x.room})),...data.notes.filter(x=>x.dueNow).map(x=>({key:x.id,msg:[x.room,x.body].filter(Boolean).join(' · ')}))]){
 if(!seen.current.has(item.key)){seen.current.add(item.key);toast.warning(item.msg,{duration:Infinity,closeButton:true});}}
 },[mode,data,l]);
 if(mode==='alerts')return null;
 async function save(input:SmsInput){setBusy(true);try{setData(await current.current(input));if(input.action==='note'){setBody('');setDue('');}toast.success(l('ثبت شد','Kaydedildi','Saved'));}catch{toast.error(l('ذخیره نشد','Kaydedilemedi','Could not save'));}finally{setBusy(false);}}
 if(!data)return <p role="status">{error?l('دریافت اطلاعات ناموفق بود','Bilgiler alınamadı','Could not load data'):'…'}</p>;
 const style='rounded-lg border bg-background p-2';
 return mode==='hours'?<form className="flex flex-wrap items-end gap-4" onSubmit={e=>{e.preventDefault();void save({action:'hours',arrival:arrival||data.arrival,departure:departure||data.departure});}}>
 <label>{l('ساعت ورود','Giriş saati','Check-in time')} <input className={style} type="time" required value={arrival||data.arrival} onChange={e=>setArrival(e.target.value)}/></label>
 <label>{l('ساعت خروج','Çıkış saati','Check-out time')} <input className={style} type="time" required value={departure||data.departure} onChange={e=>setDeparture(e.target.value)}/></label>
 <small>{marketRules(db.market).timeZone}</small><Button disabled={busy}>{l('ذخیره','Kaydet','Save')}</Button></form>:
 <section><form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();void save({action:'note',id:crypto.randomUUID(),room:room||null,due,body});}}>
 <label>{l('اتاق','Oda','Room')} <select className={style} value={room} onChange={e=>setRoom(e.target.value)}><option value="">—</option>{rooms.map(r=><option key={r.id} value={r.id}>{r.number}</option>)}</select></label>
 <label>{l('تاریخ و ساعت محلی هتل','Otel yerel tarih ve saati','Hotel local date and time')} <input className={style} type="datetime-local" required value={due} onChange={e=>setDue(e.target.value)}/></label>
 <label>{l('یادداشت','Not','Note')} <input className={style} required maxLength={600} value={body} onChange={e=>setBody(e.target.value)}/></label><Button disabled={busy}>{l('ثبت یادآور','Hatırlatıcı ekle','Add reminder')}</Button></form>
 {data.notes.map(n=><div className="mt-3 flex flex-wrap items-center gap-4 rounded-lg border p-3" key={n.id}><b>{n.room}</b><time>{new Date(n.due).toLocaleString(lang,{timeZone:marketRules(db.market).timeZone})}</time><span>{n.body}</span><Button disabled={busy} onClick={()=>save({action:'done',id:n.id})}>{l('انجام شد','Tamamlandı','Done')}</Button></div>)}</section>;
}
