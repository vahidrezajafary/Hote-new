import { useState } from "react";
import { Plus, Search, LoaderCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { toast } from "sonner";

export function OrderCreateDialog({ onManageRooms, onManageGuests }: { onManageRooms?: (() => void) | undefined; onManageGuests?: (() => void) | undefined }) {
  const { db, me, createOrder, findOrderGuests } = useStore();
  const { t, tl, lang } = useLang();
  const [open,setOpen]=useState(false), [query,setQuery]=useState(""), [guestId,setGuest]=useState(""), [deptId,setDept]=useState("");
  const [guests,setGuests]=useState<{id:string;name:string;room:string|null}[]>([]);
  const [searched,setSearched]=useState(false);
  const l = (fa: string, tr: string) => lang === "tr" ? tr : fa;
  const [cart,setCart]=useState<Record<string,number>>({}), [note,setNote]=useState(""), [busy,setBusy]=useState(false), [searching,setSearching]=useState(false);
  if(!me || me.role === "guest") return null;
  const depts=db.depts.filter(d=>d.active!==false && (me.role==="admin" || d.id===me.deptId));
  const selectedDept=deptId || depts[0]?.id || "";
  const search=async()=>{ setSearching(true);setSearched(false); try{const r=await findOrderGuests(query);setGuests(r);setGuest(r.length===1?r[0]!.id:"");setSearched(true);}catch{toast.error(t("account_error"));}finally{setSearching(false);} };
  const submit=async()=>{if(busy||!guestId||!selectedDept)return;setBusy(true);try{await createOrder({guestId,deptId:selectedDept,lang,items:Object.entries(cart).filter(([,qty])=>qty>0).map(([itemId,qty])=>({itemId,qty})),note}); toast.success(t("order_sent"));setOpen(false);setCart({});setNote("");}catch{toast.error(t("menu_save_error"));}finally{setBusy(false);} };
  return <><Button onClick={()=>{setOpen(true);setGuests([]);setGuest("");setQuery("");setSearched(false);void (async()=>{try{setGuests(await findOrderGuests(""));setSearched(true);}catch{toast.error(t("account_error"));}})();}}><Plus/>{t("new_order_for_guest")}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogTitle>{t("new_order_for_guest")}</DialogTitle><DialogDescription>{t("select_guest_room")}</DialogDescription>
      <form onSubmit={e=>{e.preventDefault();void search();}} className="flex gap-2"><Input aria-label={t("select_guest_room")} placeholder={t("select_guest_room")} value={query} maxLength={80} onChange={e=>setQuery(e.target.value)}/><Button type="submit" size="icon" disabled={searching} aria-label={t("search_accounts")}>{searching?<LoaderCircle className="animate-spin"/>:<Search/>}</Button></form>
      {searched && !searching && !guests.length && <div role="status" className="space-y-3 rounded-xl border border-border bg-muted/50 p-4 text-sm leading-7">
        <p className="font-semibold">{l("حساب مهمان فعالی برای این جست‌وجو پیدا نشد.","Bu arama için aktif misafir hesabı bulunamadı.")}</p>
        <p>{l("تعریف اتاق یا ثبت رزرو به‌تنهایی حساب مهمان ایجاد نمی‌کند. در رزرو و اقامت، رزرو را باز کنید و پس از حضور مهمان «ثبت ورود» را بزنید. سپس حساب مهمان را با شماره همان اتاق تعریف کنید؛ در ایران می‌توانید از پذیرش و دسترسی مهمان استفاده کنید.","Oda veya rezervasyon oluşturmak misafir hesabı oluşturmaz. Rezervasyonu açın ve misafir geldiğinde Giriş yap seçeneğini kullanın. Ardından aynı oda numarasıyla bir misafir hesabı oluşturun. İran kurulumunda resepsiyon misafir erişimi de kullanılabilir.")}</p>
        <div className="flex flex-wrap gap-2">
          {onManageRooms && <Button variant="outline" onClick={()=>{setOpen(false);onManageRooms();}}>{l("باز کردن رزرو و اقامت","Rezervasyonları aç")}</Button>}
          {onManageGuests && <Button variant="outline" onClick={()=>{setOpen(false);onManageGuests();}}>{l("تعریف حساب مهمان","Misafir hesabı oluştur")}</Button>}
        </div>
      </div>}
      <Select value={guestId} onValueChange={setGuest}><SelectTrigger aria-label={t("role_guest")}><SelectValue placeholder={t("role_guest")}/></SelectTrigger><SelectContent>{guests.map(g=><SelectItem key={g.id} value={g.id}>{g.name} · {t("room")} {g.room}</SelectItem>)}</SelectContent></Select>
      <Select value={selectedDept} onValueChange={id=>{setDept(id);setCart({});}}><SelectTrigger aria-label={t("dept")}><SelectValue/></SelectTrigger><SelectContent>{depts.map(d=><SelectItem key={d.id} value={d.id}>{tl(d.name)}</SelectItem>)}</SelectContent></Select>
      <div className="max-h-64 divide-y divide-border overflow-y-auto">{db.menu.filter(m=>m.deptId===selectedDept && m.active !== false && !m.removed).map(m=><label key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span>{tl(m.name)}</span><Input className="w-20 shrink-0" aria-label={`${t("quantity")} ${tl(m.name)}`} type="number" min={0} max={20} value={cart[m.id]??0} onChange={e=>setCart(c=>({...c,[m.id]:Math.max(0,Math.min(20,Number(e.target.value)||0))}))}/></label>)}</div>
      <textarea aria-label={t("free_msg")} placeholder={l("توضیحات سفارش…","Sipariş notları…")} maxLength={2000} value={note} onChange={e=>setNote(e.target.value)} className="min-h-24 rounded-md border border-input bg-background p-3 text-sm"/>
      <Button disabled={busy||!guestId||(!note.trim()&&!Object.values(cart).some(q=>q>0))} onClick={()=>void submit()}>{busy?<LoaderCircle className="animate-spin"/>:<Plus/>}{t("place_order")}</Button>
    </DialogContent></Dialog></>;
}
