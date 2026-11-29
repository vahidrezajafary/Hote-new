import {apiSms} from "./sms.functions";
import type {SmsInput} from "./sms";
import {apiAccommodationLoad,apiAccommodationAction} from "./accommodation.functions";
import type {AccommodationData,AccommodationAction} from "./accommodation";
import {apiBusinessSave} from "./business.functions";
import type {Business} from "./business";
import { apiSetupLoad, apiSetupSave } from "./setup.functions";
import type { SetupState } from "./setup-rules";
import { apiSaveRates } from "./api.functions";
import type { Rates } from "./seed";
import { apiInstallationLoad, apiInstallationSave } from "./installation.functions";
import type { Market } from "./market";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { makeSeed, DEFAULT_RATES, type DB, type Ticket, type User } from "./seed";
import { apiLoad, apiSaveConfig, apiSaveTickets, apiUploadMenuImage, apiSaveMenuItem, apiDeleteMenuItem, apiMenuBatch, apiCreateOrder, apiOrderGuests } from "./api.functions";
import type { MenuItem } from "./seed";
import { apiSendMessage } from "./api.functions";
import { useServerFn } from "@tanstack/react-start";
import { useLang, type Lang } from "./i18n";
import type { TranslatedMessage } from "./translation";
import { assistantSettings, type AssistantSettings } from "./assistant-settings";
import { apiAccountSave, apiAccountDelete } from "./accounts.functions";
import { apiFinanceAction, apiFinanceLoad } from "./finance.functions";
import type { AccountInput } from "./account-rules";
import type { FinanceInput, FinanceData } from "./finance";
import { supabase } from "@/integrations/supabase/client";
import { apiSaveAssistantSettings, apiSaveHeroSlides, apiSetLanguage } from "./api.functions";
import type { HeroSlideText } from "./hero-slides";
import { apiSaveHotelSettings } from "./api.functions";
import type { HotelSettings } from "./hotel-settings";
import { shareSnapshot } from './shared-snapshot';

// Shared data layer: everything goes through server functions (tables are not publicly reachable).
// Each viewer only receives the tickets their role may see; refreshed every few seconds.
type Ctx = { launch: {active:boolean;installer:boolean}|null; launchError:boolean; sms:(input:SmsInput)=>ReturnType<typeof apiSms>; loadAccommodation:(from:string,to:string)=>Promise<AccommodationData>; accommodationAction:(requestId:string,action:AccommodationAction,data:Record<string,unknown>)=>Promise<void>; saveBusiness:(settings:Business,expected:Business)=>Promise<void>; loadSetup:()=>ReturnType<typeof apiSetupLoad>; saveSetup:(state:SetupState,finish:boolean,revision:string)=>Promise<void>; saveRates:(rates:Rates)=>Promise<void>; loadInstallation: () => Promise<{market:Market;locked:boolean}>; saveInstallation:(market:Market,reprice:boolean)=>Promise<void>; menuBatch: (deptId: string, items: MenuItem[], groups?: string[]) => Promise<void>; saveAccount: (account: AccountInput) => Promise<void>; deleteAccount: (id: string) => Promise<void>; loadFinance: () => Promise<FinanceData>; financeAction: (action: FinanceInput["action"], data: FinanceInput["data"]) => Promise<void>; db: DB; ready: boolean; me: User | null; token: string | null; setSession: (token: string | null) => void; update: (fn: (d: DB) => DB) => void; reset: () => void; refresh: () => Promise<void>; sendMessage: (ticketId: string, text: string, lang: Lang, preset?: string) => Promise<TranslatedMessage>; uploadMenuImage: (base64: string) => Promise<{ path: string; url: string }>; saveMenuItem: (item: MenuItem) => Promise<void>; deleteMenuItem: (id: string) => Promise<void>; saveAssistantSettings: (settings: AssistantSettings) => Promise<void>; saveHeroSlides: (slides: HeroSlideText[]) => Promise<void> };
type OrderInput = { delivery?:Ticket["delivery"]; guestId:string; deptId:string; lang:Lang; items:{itemId:string;qty:number}[]; note:string; presets?:string[]; pickup?:string | undefined };
const StoreCtx = createContext<(Ctx & { createOrder:(input:OrderInput)=>Promise<Ticket>; findOrderGuests:(query:string)=>Promise<{id:string;name:string;room:string|null}[]>; setLanguage: (code: Lang, enabled: boolean, scope: string) => Promise<void>; saveHotelSettings: (settings: HotelSettings) => Promise<void> }) | null>(null);
type Config = Pick<DB, "business" | "market" | "languages" | "depts" | "users" | "menu" | "rates" | "assistant" | "slides" | "hotel">;
const TOKEN_KEY = "ely_token";
const POLL_MS = 3000;
const seedImages = new Map(makeSeed().menu.map(m => [m.id, m.image]));

function withImages(c: Config): Config {
  return { ...c, assistant: assistantSettings(c.assistant), rates: c.rates ?? DEFAULT_RATES, menu: c.menu.map((m) => { const img = m.imageRemoved ? undefined : m.imagePath ? m.image : m.image?.includes("/assets/") || !m.image ? seedImages.get(m.id) ?? m.image : m.image; return { ...m, image: img }; }) };
}
const maxSeq = (ts: Ticket[]) => ts.reduce((m, t) => Math.max(m, t.code), 1000);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { installLocales,installBusiness } = useLang();
  const smsFn=useServerFn(apiSms);
  const accommodationLoadFn=useServerFn(apiAccommodationLoad);
  const accommodationActionFn=useServerFn(apiAccommodationAction);
  const businessSaveFn=useServerFn(apiBusinessSave);
  const setupLoadFn=useServerFn(apiSetupLoad);
  const setupSaveFn=useServerFn(apiSetupSave);
  const installationLoadFn=useServerFn(apiInstallationLoad);
  const installationSaveFn=useServerFn(apiInstallationSave);
  const saveRatesFn=useServerFn(apiSaveRates);
  const accountFn = useServerFn(apiAccountSave);
  const accountDeleteFn = useServerFn(apiAccountDelete);
  const financeLoadFn = useServerFn(apiFinanceLoad);
  const financeActionFn = useServerFn(apiFinanceAction);
  const sendMessageFn = useServerFn(apiSendMessage);
  const uploadFn = useServerFn(apiUploadMenuImage);
  const batchFn = useServerFn(apiMenuBatch);
  const saveItemFn = useServerFn(apiSaveMenuItem);
  const deleteItemFn = useServerFn(apiDeleteMenuItem);
  const saveAssistantFn = useServerFn(apiSaveAssistantSettings);
  const saveSlidesFn = useServerFn(apiSaveHeroSlides);
  const saveHotelFn = useServerFn(apiSaveHotelSettings);
  const setLanguageFn = useServerFn(apiSetLanguage);
  const createOrderFn = useServerFn(apiCreateOrder);
  const orderGuestsFn = useServerFn(apiOrderGuests);
  const [db, setDb] = useState<DB>(() => ({...makeSeed(),users:[],tickets:[]}));
  const [ready, setReady] = useState(false);
  const [launch, setLaunch] = useState<{active:boolean;installer:boolean}|null>(null);
  const [launchError, setLaunchError] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<User | null>(null);
  const dbRef = useRef(db); dbRef.current = db;
  const tokenRef = useRef<string | null>(null);
  const pending = useRef(0);
  const configVersion = useRef('');
  const loading = useRef<Promise<void> | null>(null);
  const rerun = useRef(false);

  const refresh = useCallback(async () => {
    // Coalesce overlapping startup, polling and save refreshes; a refresh after
    // a mutation still gets one follow-up request rather than a stale response.
    if (loading.current) { rerun.current = true; return loading.current; }
    const request = (async () => {
    do {
    rerun.current = false;
    const tk = tokenRef.current;
    try {
      const r = await apiLoad({ data: { token: tk, configVersion: configVersion.current } });
      if (tk !== tokenRef.current) { configVersion.current = ''; rerun.current = true; continue; }
      if (pending.current) continue; // a write is in flight
      if (tk && !r.me) { sessionStorage.removeItem(TOKEN_KEY); tokenRef.current = null; setToken(null); void supabase.auth.signOut(); }
      setMe(old => shareSnapshot(old, r.me as User | null));
      setLaunch(old => shareSnapshot(old, r.launch)); setLaunchError(false);
      if ('configUnchanged' in r && r.configUnchanged) {
        setDb(old => { const tickets = shareSnapshot(old.tickets, r.tickets as Ticket[]); return tickets === old.tickets ? old : { ...old, tickets, seq: maxSeq(tickets) }; });
        setReady(true); continue;
      }
      if (!r.config) { configVersion.current = ''; setDb(d=>shareSnapshot(d,{...d,menu:[],depts:[],users:[],tickets:[]})); setReady(true); continue; }
      installLocales(r.config.languages?.locales ?? {});
      installBusiness(r.config.business);
      const next = { ...withImages(r.config as Config), tickets: r.tickets as Ticket[], seq: maxSeq(r.tickets as Ticket[]) };
      setDb(old => shareSnapshot(old, next));
      configVersion.current = 'configVersion' in r ? r.configVersion : '';
    } catch { setLaunchError(true); }
    setReady(true);
    } while (rerun.current);
    })();
    loading.current = request;
    try { await request; } finally { loading.current = null; }
  }, []);

  useEffect(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    void supabase.auth.getSession().then(({data})=>{tokenRef.current=data.session?.access_token??null;setToken(tokenRef.current);void refresh();});
    const {data:subscription}=supabase.auth.onAuthStateChange((_event,session)=>{const next=session?.access_token??null;if(next!==tokenRef.current)configVersion.current='';tokenRef.current=next;setToken(next);if(!session){setLaunch(null);setMe(null);setDb(d=>({...d,users:[],tickets:[]}));}void refresh();});
    const id = setInterval(() => { if (document.visibilityState === "visible" && !loading.current && !pending.current) void refresh(); }, POLL_MS);
    const onVis = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { subscription.subscription.unsubscribe(); clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [refresh]);

  const setSession = useCallback((tk: string | null) => {
    if (tk) sessionStorage.setItem(TOKEN_KEY, tk); else sessionStorage.removeItem(TOKEN_KEY);
    tokenRef.current = tk; setToken(tk); if (!tk) {setLaunch(null);setMe(null);setDb(d=>({...d,users:[],tickets:[]}));}
    configVersion.current = '';
    setReady(false); void refresh();
  }, [refresh]);

  const persist = useCallback(async (prev: DB, next: DB) => {
    const tk = tokenRef.current; if (!tk) return;
    pending.current++;
    try {
      const changed = next.tickets.filter((t) => prev.tickets.find((p) => p.id === t.id) !== t);
      const removed = prev.tickets.filter((p) => !next.tickets.some((t) => t.id === p.id)).map((t) => t.id);
      if (changed.length || removed.length) await apiSaveTickets({ data: { token: tk, tickets: changed, removed } });
      if (prev.depts !== next.depts || prev.users !== next.users || prev.menu !== next.menu || prev.rates !== next.rates)
        await apiSaveConfig({ data: { token: tk, config: { depts: next.depts, users: next.users, menu: next.menu, rates: next.rates } } });
    } catch {} finally { pending.current--; }
    void refresh();
  }, [refresh]);

  const update = useCallback((fn: (d: DB) => DB) => {
    const prev = dbRef.current; const next = fn(prev);
    dbRef.current = next; setDb(next); void persist(prev, next);
  }, [persist]);

  const reset = useCallback(() => { const s = makeSeed(); update(() => s); }, [update]);

  const sendMessage = useCallback(async (ticketId: string, text: string, lang: Lang, preset?: string) => {
    const tk = tokenRef.current;
    if (!tk) throw new Error("Unauthorized");
    const message = await sendMessageFn({ data: { token: tk, ticketId, id: crypto.randomUUID(), text, lang, ...(preset ? { preset } : {}) } });
    await refresh();
    return message;
  }, [sendMessageFn, refresh]);

  const uploadMenuImage = async (base64: string) => { const tk = tokenRef.current; if (!tk) throw new Error("Unauthorized"); return uploadFn({ data: { token: tk, base64 } }); };
  const menuBatch = async (deptId: string, items: MenuItem[], groups?: string[]) => { const tk = tokenRef.current; if (!tk) throw new Error("Unauthorized"); pending.current++; try { await batchFn({ data: { token: tk, deptId, items, groups } }); } finally { pending.current--; await refresh(); } };
  const saveMenuItem = async (item: MenuItem) => { const tk = tokenRef.current; if (!tk) throw new Error("Unauthorized"); await saveItemFn({ data: { token: tk, item } }); await refresh(); };
  const deleteMenuItem = async (id: string) => { const tk = tokenRef.current; if (!tk) throw new Error("Unauthorized"); await deleteItemFn({ data: { token: tk, id } }); await refresh(); };
  const saveAssistantSettings = async (settings: AssistantSettings) => { const tk = tokenRef.current; if (!tk) throw new Error("Unauthorized"); await saveAssistantFn({ data: { token: tk, settings } }); await refresh(); };
  const deleteAccount = async (id:string) => {const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");await accountDeleteFn({data:{token:tk,id}});await refresh();};
  const saveAccount = async (account:AccountInput) => {const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");await accountFn({data:{token:tk,account}});await refresh();};
  const loadFinance = async () => {const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");return financeLoadFn({data:{token:tk}});};
  const financeAction = async (action:FinanceInput["action"],data:FinanceInput["data"]) => {const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");await financeActionFn({data:{token:tk,action,data}});await refresh();};
  const saveHeroSlides = async (slides: HeroSlideText[]) => { const tk = tokenRef.current; if (!tk) throw new Error("Unauthorized"); await saveSlidesFn({ data: { token: tk, slides } }); await refresh(); };
  const saveHotelSettings = async (settings: HotelSettings) => { const tk = tokenRef.current; if (!tk) throw new Error("Unauthorized"); await saveHotelFn({ data: { token: tk, settings } }); await refresh(); };
  const setLanguage = async (code: Lang, enabled: boolean, scope: string) => { const tk = tokenRef.current; if (!tk) throw new Error("Unauthorized"); pending.current++; try { await setLanguageFn({ data: { token: tk, code, enabled, scope } }); } finally { pending.current--; await refresh(); } };
  const createOrder = async (input:OrderInput) => { const tk=tokenRef.current; if(!tk) throw new Error("Unauthorized"); const saved=await createOrderFn({data:{...input,presets:input.presets??[],id:crypto.randomUUID(),token:tk}}); await refresh(); return saved; };
  const findOrderGuests = async (query:string) => { const tk=tokenRef.current; if(!tk) throw new Error("Unauthorized"); return orderGuestsFn({data:{token:tk,query}}); };
  const loadSetup=async()=>{const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");return setupLoadFn({data:{token:tk}});};
  const saveSetup=async(state:SetupState,finish:boolean,revision:string)=>{const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");await setupSaveFn({data:{token:tk,state,finish,revision}});};
  const loadInstallation=async()=>{const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");return installationLoadFn({data:{token:tk}});};
  const saveInstallation=async(market:Market,reprice:boolean)=>{const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");await installationSaveFn({data:{token:tk,market,reprice}});await refresh();};
  const saveRates=async(rates:Rates)=>{const tk=tokenRef.current;if(!tk)throw new Error("Unauthorized");await saveRatesFn({data:{token:tk,rates:{usd:rates.usd,sar:rates.sar,fx:rates.fx??{},langCurrency:rates.langCurrency??{}}}});await refresh();};
  const loadAccommodation=async(from:string,to:string)=>{const tk=tokenRef.current;if(!tk)throw Error("Unauthorized");return accommodationLoadFn({data:{token:tk,from,to}});};
  const accommodationAction=async(requestId:string,action:AccommodationAction,data:Record<string,unknown>)=>{const tk=tokenRef.current;if(!tk)throw Error("Unauthorized");await accommodationActionFn({data:{token:tk,requestId,action,data}});};
  const saveBusiness=async(settings:Business,expected:Business)=>{const tk=tokenRef.current;if(!tk)throw Error("Unauthorized");await businessSaveFn({data:{token:tk,settings,expected}});await refresh();};
  const sms=async(input:SmsInput)=>{const tk=tokenRef.current;if(!tk)throw Error("Unauthorized");return smsFn({data:{token:tk,input}});};
  return <StoreCtx.Provider value={{ launch, launchError, sms, loadAccommodation,accommodationAction,saveBusiness,loadSetup,saveSetup,saveRates, loadInstallation,saveInstallation, menuBatch, createOrder, findOrderGuests, setLanguage, saveHotelSettings, saveAccount, deleteAccount, loadFinance, financeAction, db, ready, me, token, setSession, update, reset, refresh, sendMessage, uploadMenuImage, saveMenuItem, deleteMenuItem, saveAssistantSettings, saveHeroSlides }}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useStore outside provider");
  return c;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
