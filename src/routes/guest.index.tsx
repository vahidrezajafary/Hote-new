import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChefHat, Coffee, ConciergeBell, Shirt, Sofa, Waves, Presentation, ClipboardList, ArrowRight, Building2 } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { deptActive } from "@/lib/seed";
import { useHotel } from "@/lib/use-hotel";
import { hotelImage } from "@/lib/hotel-settings";
import restaurant from "@/assets/dept-restaurant.jpg";
import cafe from "@/assets/dept-cafe.jpg";
import laundry from "@/assets/dept-laundry.jpg";
import lobby from "@/assets/hero-lobby.jpg";
import lounge from "@/assets/dept-lounge.jpg";
import spa from "@/assets/dept-spa.jpg";
import halls from "@/assets/dept-halls.jpg";

export const Route = createFileRoute("/guest/")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Guest services", "Browse hotel departments and follow your requests.", loaderData?.name), component: GuestHome });

function GuestHome() {
  const hotel = useHotel();
  const { t, tl } = useLang(); const { user } = useAuth(); const { db } = useStore();
  const open = db.tickets.filter((x) => x.guestId === user?.id && (x.status === "new" || x.status === "progress")).length;
  const name = (id: string) => tl(db.depts.find((d) => d.id === id)?.name);
  const tiles = [
    { id: "d-rest", to: "/guest/restaurant" as const, img: restaurant, icon: ChefHat, n: name("d-rest") },
    { id: "d-cafe", to: "/guest/cafe" as const, img: cafe, icon: Coffee, n: name("d-cafe") },
    { id: "d-laun", to: "/guest/laundry" as const, img: laundry, icon: Shirt, n: name("d-laun") },
    { id: "d-lounge", to: "/guest/lounge" as const, img: lounge, icon: Sofa, n: name("d-lounge") },
    { id: "d-spa", to: "/guest/spa" as const, img: spa, icon: Waves, n: name("d-spa") },
    { id: "d-recp", to: "/guest/reception" as const, img: lobby, icon: ConciergeBell, n: name("d-recp") },
    { id: "d-halls", to: "/guest/halls" as const, img: halls, icon: Presentation, n: name("d-halls") },
  ].filter((d) => deptActive(db.depts.find((x) => x.id === d.id)));
  return (
    <div>
      <div className="animate-fade-up">
        <p className="text-primary">{t("hello")}, {user?.name.split(" ")[0]}</p>
        <h1 className="mt-1 font-display text-4xl md:text-5xl">{t("guest_home_sub")}</h1>
      </div>
      <Link to="/guest/requests" className="animate-fade-up mt-6 flex items-center justify-between rounded-2xl glass p-5 transition-colors hover:border-primary/50" style={{ animationDelay: "100ms" }}>
        <span className="flex items-center gap-3"><ClipboardList className="text-primary" />{t("my_requests")}</span>
        <span className="flex items-center gap-3">{open > 0 && <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-primary-foreground">{open}</span>}<ArrowRight className="h-4 w-4 rtl:rotate-180" /></span>
      </Link>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {tiles.map((d, i) => (
          <Link key={d.to} to={d.to} className="animate-fade-up group relative h-56 overflow-hidden rounded-3xl border border-border md:h-72" style={{ animationDelay: `${200 + i * 100}ms` }}>
            {hotelImage(hotel, `dept-${d.id}`, d.img) && <img src={hotelImage(hotel, `dept-${d.id}`, d.img)} alt={d.n} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.5s] group-hover:scale-110" />}
            <div className="absolute inset-0 bg-hero-fade" />
            <div className="absolute bottom-0 start-0 flex items-center gap-3 p-6"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold text-primary-foreground shadow-gold"><d.icon /></span><span className="font-display text-3xl">{d.n}</span></div>
          </Link>
        ))}
        {db.depts.filter((d) => (d.kind === "custom" || d.kind === "housekeeping") && deptActive(d)).map((d) => <Link key={d.id} to="/guest/department/$deptId" params={{ deptId: d.id }} className="flex min-h-40 items-center gap-4 rounded-md border border-border bg-card p-6 transition-colors hover:border-primary"><>{d.kind==="housekeeping"?<img src={hotelImage(hotel, `dept-${d.id}`, "/service-images/housekeeping/hk-clean.jpg")} alt="" loading="lazy" decoding="async" className="h-28 w-36 rounded-xl object-cover"/>:<Building2 className="h-8 w-8 shrink-0 text-primary" />}</><span className="break-words font-display text-2xl">{tl(d.name)}</span><ArrowRight className="ms-auto shrink-0 rtl:rotate-180" /></Link>)}
      </div>
    </div>
  );
}
