import {ReceptionDesk} from '@/components/ely/ReceptionDesk';
import {ReceptionAccessPanel} from "@/components/ely/ReceptionAccessPanel";
import {AccommodationPanel} from "@/components/ely/AccommodationPanel";
import {moduleEnabled} from "@/lib/business";
import { hotelPageHead } from "@/lib/page-head";
import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FinancePanel } from "@/components/ely/FinancePanel";
import { PanelTop, RequireRole } from "@/components/ely/panel";
import { TicketBoard } from "@/components/ely/TicketBoard";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useAlerts } from "@/lib/useAlerts";
import { GlassExperience } from "@/components/ely/GlassExperience";
import { ClipboardList, Wallet } from "lucide-react";

export const Route = createFileRoute("/staff")({
  loader: () => apiHotelIdentity(),
  head: ({ loaderData }) => hotelPageHead("Staff panel", "Department inbox for hotel staff.", loaderData?.name),
  component: () => <RequireRole roles={["staff","department_manager"]}><Staff /></RequireRole>,
});

function Staff() {
  const { t, tl, lang } = useLang(); const { db, ready } = useStore(); const { user } = useAuth();
  const [tab,setTab]=useState("orders");
  const tickets = useMemo(() => db.tickets.filter((x) => x.deptId === user?.deptId), [db.tickets, user?.deptId]);
  const { perm, request } = useAlerts(tickets, db.users, ready, { lang, req: t("new_request"), msg: t("new_message") });
  const open = tickets.filter((x) => x.status === "new").length;
  const dept = db.depts.find((d) => d.id === user?.deptId);
  const canRooms=moduleEnabled(db.business,'accommodation')&&dept?.active!==false&&['reception','housekeeping'].includes(dept?.kind||'');
  const canAccess=canRooms&&dept?.kind==='reception'&&db.market?.country==='IR';
  return (
    <GlassExperience deptId={user?.deptId} className="staff-experience">
      {canRooms && dept?.kind==='reception' && <ReceptionDesk mode='alerts'/>}
      <PanelTop subtitle={tl(dept?.name)} right={
        perm === "granted" ? <span className="hidden items-center gap-1.5 rounded-full border border-success/40 px-3 py-1.5 text-xs text-success sm:flex"><BellRing className="h-3.5 w-3.5" />{t("notif_on")}</span>
        : perm !== "unsupported" && <Button variant="outline" size="sm" onClick={request}><Bell className="h-3.5 w-3.5" /><span className="hidden sm:inline">{t("enable_notif")}</span></Button>
      } />
      <main className="experience-content mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-3 text-xl font-semibold"><ClipboardList className="h-5 w-5 text-primary" />{tl(dept?.name)}</h1>
          {open > 0 && <span className="rounded-full bg-warning/15 px-3 py-1 text-sm text-warning">{open} {t("st_new")}</span>}
        </div>
        {(user?.role==='department_manager'||canRooms)&&<div className="mb-4 flex flex-wrap gap-2"><Button variant={tab==='orders'?'default':'outline'} onClick={()=>setTab('orders')}><ClipboardList/>{t('orders')}</Button>{user?.role==='department_manager'&&<Button variant={tab==='finance'?'default':'outline'} onClick={()=>setTab('finance')}><Wallet/>{t('finance')}</Button>}{canRooms&&<Button variant={tab==='rooms'?'default':'outline'} onClick={()=>setTab('rooms')}>{dept?.kind==='housekeeping'?(lang==='tr'?'Kat hizmetleri':lang==='en'?'Housekeeping':'خانه‌داری اتاق‌ها'):(lang==='tr'?'Odalar ve konaklama':lang==='en'?'Rooms and stays':'اتاق و اقامت')}</Button>}{canAccess&&<Button variant={tab==='access'?'default':'outline'} onClick={()=>setTab('access')}>پذیرش و دسترسی مهمان</Button>}</div>}
        <div key={tab} className="animate-fade-up">{tab==='access'&&canAccess?<div className="admin-surface"><ReceptionAccessPanel/></div>:tab==='rooms'&&canRooms?<div className="admin-surface"><AccommodationPanel initialTab={dept?.kind==='housekeeping'?'cleaning':'calendar'}/></div>:tab==='finance'&&user?.role==='department_manager'?<div className="admin-surface"><FinancePanel/></div>:<TicketBoard tickets={tickets}/>}</div>
      </main>
    </GlassExperience>
  );
}
