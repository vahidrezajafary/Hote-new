import { hotelPageHead } from "@/lib/page-head";
import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { createFileRoute, Outlet, Link, useLocation } from "@tanstack/react-router";
import { LogIn, LayoutDashboard } from "lucide-react";
import { homeFor } from "./login";
import { PanelTop } from "@/components/ely/panel";
import { SupportDock } from "@/components/ely/SupportDock";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { GlassExperience } from "@/components/ely/GlassExperience";

export const Route = createFileRoute("/guest")({
  loader: () => apiHotelIdentity(),
  head: ({ loaderData }) => hotelPageHead("Guest", "Order food, coffee, laundry and reception services.", loaderData?.name),
  component: GuestShell,
});

function GuestShell() {
  const { t } = useLang(); const { user } = useAuth();
  const pathname = useLocation({ select: location => location.pathname });
  const departments: Record<string, string> = { restaurant: "d-rest", cafe: "d-cafe", laundry: "d-laun", spa: "d-spa", lounge: "d-lounge", reception: "d-recp", halls: "d-halls" };
  const segment = pathname.split("/")[2] ?? "";
  const deptId = segment === "department" ? decodeURIComponent(pathname.split("/")[3] ?? "") : departments[segment];
  // Everyone may browse every service; only signed-in guests can place orders.
  const signIn = <Link to="/login" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm"><LogIn className="h-4 w-4 rtl:rotate-180" />{t("nav_login")}</Link>;
  return <GlassExperience deptId={deptId} className="guest-experience">{user?.role === "guest" ? <PanelTop subtitle={`${t("room")} ${user.room}`} /> : user ? <PanelTop right={<Link to={homeFor(user)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm"><LayoutDashboard className="h-4 w-4" />{t("my_panel")}</Link>} /> : <PanelTop right={signIn} />}<main className="experience-content mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-9"><Outlet /></main><SupportDock /></GlassExperience>;
}
