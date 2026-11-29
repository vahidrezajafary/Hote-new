import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ClipboardList } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { useHotel } from "@/lib/use-hotel";
import { GuestServices } from "@/components/ely/GuestServices";

export const Route = createFileRoute("/guest/")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Guest services", "Browse hotel departments and follow your requests.", loaderData?.name), component: GuestHome });

function GuestHome() {
  const { t, lang } = useLang();
  const { user } = useAuth();
  const { db } = useStore();
  const hotel = useHotel();
  const open = db.tickets.filter(ticket => ticket.guestId === user?.id && (ticket.status === "new" || ticket.status === "progress")).length;
  return <div className="guest-services-home pb-8">
    <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-2 text-sm font-medium text-primary">{user ? `${t("hello")}, ${user.name.split(" ")[0]}` : hotel.hotelName}</p>
        <h1 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{t("guest_home_sub")}</h1>
      </div>
      {user?.role === "guest" && <Link to="/guest/requests" className="inline-flex shrink-0 items-center gap-3 self-start rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold shadow-sm hover:border-primary sm:self-auto">
        <ClipboardList className="h-5 w-5 text-primary" />{t("my_requests")}
        {open > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{new Intl.NumberFormat(lang).format(open)}</span>}
        <ArrowRight className="h-4 w-4 rtl:rotate-180" />
      </Link>}
    </div>
    <GuestServices />
  </div>;
}
