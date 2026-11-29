import {toast} from "sonner";
import {orderSnapshot,changedOrders,nextWaitingOrder} from "@/lib/order-reactions";
import {moduleEnabled} from "@/lib/business";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bot, ChevronLeft, LogIn, MessagesSquare } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useLang, isRtl } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { GUEST_REPLIES } from "@/lib/seed";
import { newTicket } from "@/lib/tickets";
import { ChatThread } from "./panel";
import { VoiceAssistantPanel } from "./VoiceAssistant";
import { AssistantMascot } from "./AssistantMascot";
import { ringHotelBell } from "@/lib/assistant-bell";

/** Floating help launcher for guests: answer bot + translated chat with every department. */
export function SupportDock() {
  const unreadDescriptionId = useId();
  const { t, tl, lang } = useLang(); const { db, update, ready } = useStore(); const { user } = useAuth();
  const [open, setOpen] = useState(false); const [dept, setDept] = useState<string | null>(null);
  const hasAssistant=moduleEnabled(db.business,"assistant");
  const guest = user?.role === "guest" ? user : null;
  const [tab,setTab] = useState("bot");
  const [ticketId,setTicketId] = useState<string | null>(null);
  const [seen,setSeen] = useState<Record<string,string>>({});
  const storageKey = "ely_read_chats_" + (guest?.id ?? "");
  useEffect(() => { try {setSeen(JSON.parse(localStorage.getItem(storageKey) || "{}"));} catch { setSeen({}); } },[storageKey]);
  const mine = db.tickets.filter(t => guest && t.guestId === guest.id);
  const lastOrders=useRef<{user:string;orders:ReturnType<typeof orderSnapshot>}|null>(null);
  useEffect(()=>{
    if(!ready || !guest){lastOrders.current=null;return;}
    const orders=orderSnapshot(db.tickets,guest.id), before=lastOrders.current;
    lastOrders.current={user:guest.id,orders};
    if(before?.user!==guest.id)return;
    for(const event of changedOrders(before.orders,orders)){
      toast(t(("st_"+event.status) as "st_new"|"st_progress"|"st_done"|"st_cancelled")+" · #"+event.code,{
        id:"guest-order-"+event.id,icon:<span aria-hidden="true" className="order-reaction-icon">{event.emoji}</span>,
      });
    }
  },[ready,guest?.id,db.tickets,t]);
  const [waiting,setWaiting]=useState<{id:string;code:number;guest:string}|null>(null);
  const shownWaits=useRef(new Set<string>());
  useEffect(()=>{
    if(!ready || !guest || waiting)return;
    const key="ely_wait_reactions_"+guest.id;
    try{for(const id of JSON.parse(sessionStorage.getItem(key)||"[]"))shownWaits.current.add(id);}catch{}
    const next=nextWaitingOrder(db.tickets,guest.id,dept=>db.rates.alerts?.[dept]??db.rates.alert??10,shownWaits.current);
    if(!next)return;
    const show=()=>{
      if(document.visibilityState!=="visible" || Date.now()<next.due || shownWaits.current.has(next.id))return;
      shownWaits.current.add(next.id);
      try{sessionStorage.setItem(key,JSON.stringify([...shownWaits.current].slice(-300)));}catch{}
      setWaiting({id:next.id,code:next.code,guest:guest.id});
    };
    const timer=setTimeout(show,Math.max(0,next.due-Date.now()));
    document.addEventListener("visibilitychange",show);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",show);};
  },[db.tickets,db.rates,guest?.id,ready,waiting]);
  useEffect(()=>{
    if(!waiting)return;
    const timer=setTimeout(()=>setWaiting(null),4800);
    return ()=>clearTimeout(timer);
  },[waiting]);
  const showWait=waiting && waiting.guest===guest?.id && mine.some(t=>t.id===waiting.id&&(t.status==="new"||t.status==="progress"));
  const incoming = mine.filter(t => { const m=t.messages.at(-1); return m && m.from !== guest?.id && seen[t.id] !== m.id; }).sort((a,b) => b.messages.at(-1)!.at - a.messages.at(-1)!.at);
  const unread = incoming.length;
  const active = mine.find(t => t.id === ticketId && t.deptId === dept) ?? mine.find(t => t.deptId === dept && t.status !== "done" && t.status !== "cancelled");
  const last = active?.messages.at(-1);
  useEffect(() => {
    if (!open || tab !== "chat" || !active || !last || last.from === guest?.id || seen[active.id] === last.id) return;
    const next = {...seen,[active.id]:last.id}; setSeen(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));} catch {}
  },[open,tab,active,last,guest?.id,seen,storageKey]);
  function openDepartment(id: string) {setDept(id); setTicketId(incoming.find(t => t.deptId === id)?.id ?? null);}
  const start = (deptId: string) => guest && update((d) => newTicket(d, { guestId: guest.id, guestLang: lang, deptId, items: [], presets: [], note: "" }));
  return <>
    {showWait && <div role="status" className="guest-wait-reaction"><span aria-hidden="true">⏳</span><span>{t("still_waiting")} · #{waiting.code}</span></div>}
    <Button variant="ghost" onClick={() => { void ringHotelBell(); setTab(unread || !hasAssistant ? "chat" : "bot"); if (incoming[0]) openDepartment(incoming[0].deptId); else setDept(null); setOpen(true); }} aria-label={t(hasAssistant?"sup_bot":"sup_title")} aria-describedby={unread > 0 ? unreadDescriptionId : undefined} title={t(hasAssistant?"sup_bot":"sup_title")} aria-expanded={open} aria-haspopup="dialog" data-support-launcher="true" className="assistant-launcher group fixed bottom-5 end-5 z-40 h-14 w-14 rounded-2xl border border-border bg-card p-0 shadow-lg hover:bg-accent">
      <span className="assistant-launcher-label pointer-events-none absolute bottom-full end-0 mb-2 whitespace-nowrap text-xs font-medium">{t(hasAssistant?"sup_bot":"sup_title")}</span>
      {hasAssistant?<AssistantMascot compact />:<MessagesSquare className="size-12 rounded-full bg-primary p-3 text-primary-foreground"/>}
      {unread > 0 && <span aria-hidden="true" className="absolute -top-1 -end-1 grid h-6 min-w-6 place-items-center rounded-full bg-destructive px-1 text-[11px] text-destructive-foreground">{unread}</span>}
    </Button>
    <span id={unreadDescriptionId} className="sr-only" role="status" aria-live="polite" aria-atomic="true">{unread > 0 ? `${unread} ${t("new_message")}` : ""}</span>
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent closeLabel={t("cart_close")} side={isRtl(lang) ? "left" : "right"} className="assistant-sheet flex w-full flex-col gap-5 overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b border-border pb-4 text-start"><SheetTitle className="flex items-center gap-2"><Bot className="h-5 w-5 text-primary" />{t("sup_bot")}</SheetTitle><SheetDescription className="sr-only">{t("sup_title")}</SheetDescription></SheetHeader>
        <Tabs value={tab} onValueChange={setTab} className="flex flex-1 flex-col">
          <TabsList className="grid h-auto w-full grid-cols-2">{hasAssistant&&<TabsTrigger value="bot" className="min-h-12 flex-col gap-1 whitespace-normal text-center text-xs"><Bot className="h-4 w-4" />{t("sup_bot")}</TabsTrigger>}<TabsTrigger value="chat" className="min-h-12 flex-col gap-1 whitespace-normal text-center text-xs"><MessagesSquare className="h-4 w-4" />{t("sup_depts")}</TabsTrigger></TabsList>
          {hasAssistant&&<TabsContent value="bot" className="mt-2 flex-1 data-[state=active]:flex data-[state=active]:flex-col"><VoiceAssistantPanel /></TabsContent>}
          <TabsContent value="chat" className="mt-4 space-y-3">
            {!guest ? <div className="space-y-4 text-center"><p>{t("sup_signin")}</p><Button asChild><Link to="/login">{t("nav_login")}</Link></Button></div> : !dept ? <>
              <p className="text-sm text-muted-foreground">{t("sup_depts_desc")}</p>
              <div className="grid gap-2">{db.depts.filter((d) => d.active !== false).map((d) => <Button variant="outline" key={d.id} onClick={() => openDepartment(d.id)} className="h-auto justify-between px-4 py-3 text-start text-sm"><span>{tl(d.name)} {incoming.some(t => t.deptId === d.id) && <span className="inline-block size-2 rounded-full bg-red-500" aria-label={t("new_message")}/>}</span><ChevronLeft className="h-4 w-4 opacity-60 ltr:rotate-180" /></Button>)}</div>
            </> : <>
              <Button variant="ghost" onClick={() => setDept(null)} className="text-sm text-muted-foreground hover:text-primary">← {tl(db.depts.find((d) => d.id === dept)?.name)}</Button>
              {active ? <ChatThread tk={active} presets={GUEST_REPLIES} presetPrefix="g_" /> : <Button className="w-full" onClick={() => start(dept)}><MessagesSquare />{t("sup_start")}</Button>}
            </>}
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  </>;
}
