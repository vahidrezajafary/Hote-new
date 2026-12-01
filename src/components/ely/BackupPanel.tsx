import {useEffect,useState} from 'react';
import {useStore} from '@/lib/store';
import {Button} from '@/components/ui/button';
type Item={id:string;created:number;bytes:number;sha256:string};
type State={job:{status:string;action?:string;phase?:string;id?:string;error?:string;safetyBackup?:string};backups:Item[]};
export function BackupPanel(){
 const {token}=useStore();const [state,setState]=useState<State|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState(''),[confirm,setConfirm]=useState('');
 async function call(action:string,id='',body?:File){
  const r=await fetch(`/api/backup?action=${action}&id=${encodeURIComponent(id)}`,{method:'POST',headers:{Authorization:`Bearer ${token}`,...(body?{'X-File-Size':String(body.size)}:{}),...(action==='restore'?{'X-Confirm':'RESTORE'}:{})},...(body?{body}:{})});
  if(!r.ok)throw Error('عملیات انجام نشد؛ اتصال، اعتبار فایل و وضعیت سرویس را بررسی کنید.');return r;
 }
 async function refresh(){try{setState(await (await call('status')).json());setError('');}catch{setError('ارتباط با سرویس برقرار نیست. اگر عملیات در حال اجراست، پس از پایان توقف کوتاه دوباره بررسی کنید.');}}
 useEffect(()=>{void refresh();const i=setInterval(()=>void refresh(),5000);return()=>clearInterval(i)},[token]);
 async function run(action:string,id='',file?:File){setBusy(true);setError('');try{
  const r=await call(action,id,file);
  if(action==='download'){const u=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=u;a.download=`ELY-${id}.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);}
  if(action==='upload'){const d=await r.json();setSelected(d.id);await call('validate',d.id);}
  if(action==='validate')setSelected(id);
  if(action==='restore')setConfirm('');
  await refresh();
 }catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const running=busy||state?.job.status==='running';
 const validated=state?.job.status==='done'&&state.job.action==='validate'&&state.job.id===selected;
 return <section className="space-y-4 rounded-xl border border-border bg-card p-5" dir="rtl">
  <h2 className="text-xl font-bold">پشتیبان‌گیری و بازیابی</h2>
  <p>بکاپ شامل دیتابیس، حساب‌ها، عکس‌های آپلودی، فایل‌های عمومی، ترجمه‌ها و تنظیمات بازیابی است. فایل خصوصی است؛ آن را عمومی نکنید.</p>
  <p className="text-sm text-muted-foreground">ساخت بکاپ و بازیابی، خدمات مجموعه را برای مدتی کوتاه متوقف می‌کند. در زمان کم‌تردد انجام دهید. فایل‌ها مخصوص همین نصب و همین نسخه‌اند؛ انتقال به سرور دیگر نیاز به فرایند مهاجرت دارد.</p>
  <div className="flex flex-wrap gap-3"><Button disabled={running} onClick={()=>{if(window.confirm('برای گرفتن نسخهٔ هماهنگ عکس‌ها و دیتابیس، خدمات موقتاً متوقف می‌شوند. ادامه می‌دهید؟'))void run('create')}}>ساخت بکاپ جدید</Button><Button variant="outline" disabled={busy} onClick={()=>void refresh()}>بررسی وضعیت</Button>
   <label className="rounded border p-2">بارگذاری ZIP برای بررسی<input type="file" accept=".zip" disabled={running} className="block max-w-full" onChange={e=>{const f=e.target.files?.[0];if(f)void run('upload','',f);e.target.value=''}}/></label></div>
  {error&&<p role="alert" className="text-destructive">{error}</p>}
  {state?.job.status==='running'&&<p role="status">عملیات در حال اجراست؛ تا پایان، سفارش یا تنظیمات جدید ثبت نکنید.</p>}
  {state?.job.status==='failed'&&<p role="alert" className="text-destructive">عملیات ناموفق بود. کد: {state.job.error} — فایل نامعتبر یا متعلق به نصب/نسخهٔ دیگر قابل بازیابی نیست.</p>}
  {state?.job.status==='done'&&<p role="status">عملیات به پایان رسید.{state.job.action==='restore'?' برای استفاده از حساب‌های بازیابی‌شده دوباره وارد شوید.':''}</p>}
  <div className="space-y-3">{state?.backups.map(b=><div key={b.id} className="flex flex-wrap items-center gap-3 rounded border p-3"><div className="grow"><p dir="ltr">{b.id}</p><p>{new Date(b.created*1000).toLocaleString('fa-IR')} · {(b.bytes/1024**2).toFixed(1)} MB</p><p className="break-all text-xs" dir="ltr">SHA256: {b.sha256}</p></div><Button variant="outline" disabled={running} onClick={()=>void run('download',b.id)}>دانلود ZIP</Button><Button variant="outline" disabled={running} onClick={()=>void run('validate',b.id)}>بررسی برای بازیابی</Button></div>)}</div>
  {validated&&<div className="space-y-3 rounded border border-destructive p-4"><p>فایل در دیتابیس جداگانه بازیابی و بررسی شد. ادامه، اطلاعات فعلی را با این بکاپ جایگزین می‌کند؛ ابتدا بکاپ ایمنی جدید ساخته می‌شود. حساب‌ها و رمزهای زمان بکاپ بازمی‌گردند. برای جلوگیری از چاپ دوبارهٔ سفارش‌های قدیمی، اتصال چاپگرها باید دوباره جفت‌سازی شود.</p><label>برای تأیید بنویسید «بازیابی»<input className="mx-2 rounded border bg-background p-2" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label><Button disabled={running||confirm!=='بازیابی'} variant="destructive" onClick={()=>void run('restore',selected)}>بازیابی این نسخه</Button></div>}
 </section>
}
