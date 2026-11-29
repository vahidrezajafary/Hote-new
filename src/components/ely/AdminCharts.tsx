import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, ChartPie, ChartNoAxesCombined } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";

const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
export function AdminCharts() {
  const { db } = useStore(); const { t, tl, lang } = useLang();
  const [days, setDays] = useState(7); const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const locale = lang === "fa" ? "fa-IR" : "en";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const start = new Date(today); start.setDate(start.getDate() - days + 1);
  const tickets = db.tickets.filter(ticket => ticket.createdAt >= start.getTime());
  const trend = Array.from({ length: days }, (_, i) => {
    const date = new Date(start); date.setDate(date.getDate() + i);
    const next = new Date(date); next.setDate(next.getDate() + 1);
    return { name: date.toLocaleDateString(locale, { day: "numeric", month: "short" }), count: tickets.filter(ticket => ticket.createdAt >= date.getTime() && ticket.createdAt < next.getTime()).length };
  });
  const departments = db.depts.map(dept => ({ name: tl(dept.name), count: tickets.filter(ticket => ticket.deptId === dept.id).length }));
  const states = (["new", "progress", "done", "cancelled"] as const).map((status, i) => ({ name: t((["st_new", "st_progress", "st_done", "st_cancelled"] as const)[i] ?? "st_new"), count: tickets.filter(ticket => ticket.status === status).length }));
  const tooltip = { contentStyle: { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)" }, itemStyle: { color: "var(--foreground)" }, cursor: false as const };
  const tick = { fill: "var(--muted-foreground)", fontSize: 10 };
  return <section className="admin-analytics">
    <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="text-sm font-semibold">{t("hotel_pulse")}</h2><div className="admin-period flex gap-1 rounded-md p-1">{[7, 30].map(n => <Button key={n} variant="ghost" size="sm" aria-pressed={days === n} className={days === n ? "admin-nav-selected" : ""} onClick={() => setDays(n)}>{n.toLocaleString(locale)} {t("chart_days")}</Button>)}</div></div>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="admin-chart glass rounded-lg p-5"><div className="mb-3 flex items-start justify-between"><div><h3 className="text-sm font-medium">{t("order_activity")}</h3><div className="mt-2 flex items-baseline gap-2"><strong className="text-2xl">{tickets.length.toLocaleString(locale)}</strong><span className="text-xs text-muted-foreground">{t("orders")}</span></div></div><Activity className="h-5 w-5 text-primary" /></div><div className="h-44" dir="ltr">{mounted && <ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{ top: 10, right: 8, bottom: 0, left: -25 }}><defs><linearGradient id="admin-trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.4} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 6" /><XAxis dataKey="name" tick={tick} axisLine={false} tickLine={false} minTickGap={30} /><YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} /><Tooltip {...tooltip} /><Area type="monotone" name={t("orders")} dataKey="count" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#admin-trend-fill)" isAnimationActive={false} /></AreaChart></ResponsiveContainer>}</div></div>
      <div className="admin-chart glass rounded-lg p-5"><div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-medium">{t("request_status_chart")}</h3><ChartPie className="h-5 w-5 text-info" /></div><div className="relative h-36" dir="ltr">{mounted && tickets.length > 0 ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={states} dataKey="count" nameKey="name" innerRadius={45} outerRadius={62} paddingAngle={5} stroke="none" isAnimationActive={false}>{states.map((s, i) => <Cell key={s.name} fill={colors[i]} />)}</Pie><Tooltip {...tooltip} /></PieChart></ResponsiveContainer> : <div className="admin-empty-ring mx-auto h-28 w-28 rounded-full" />}<div className="pointer-events-none absolute inset-0 grid place-content-center text-center"><strong className="text-2xl">{tickets.length.toLocaleString(locale)}</strong><span className="text-[10px] text-muted-foreground">{t("orders")}</span></div></div><div className="mt-3 grid grid-cols-2 gap-3">{states.map((s, i) => <div key={s.name} className="flex items-center gap-2 text-xs"><span className={`admin-chart-dot admin-chart-dot-${i}`} /><span className="min-w-0 flex-1 truncate text-muted-foreground">{s.name}</span><strong>{s.count.toLocaleString(locale)}</strong></div>)}</div></div>
      <div className="admin-chart glass rounded-lg p-5 lg:col-span-2"><div className="mb-4 flex items-center justify-between"><h3 className="text-sm font-medium">{t("orders_by_department")}</h3><ChartNoAxesCombined className="h-5 w-5 text-primary" /></div><div className="h-32" dir="ltr">{mounted && <ResponsiveContainer width="100%" height="100%"><BarChart data={departments} margin={{ top: 0, right: 8, bottom: 0, left: -25 }}><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 6" /><XAxis dataKey="name" tick={tick} axisLine={false} tickLine={false} interval="preserveStartEnd" /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={tick} /><Tooltip {...tooltip} /><Bar name={t("orders")} dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false}>{departments.map((d, i) => <Cell key={d.name} fill={colors[i % colors.length]} />)}</Bar></BarChart></ResponsiveContainer>}</div></div>
    </div>
  </section>;
}