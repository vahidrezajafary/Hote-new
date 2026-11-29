import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Building2, ChefHat, Coffee, ConciergeBell, Presentation, Shirt, Sofa, Sparkles, Waves } from "lucide-react";
import { useLang } from "@/lib/i18n";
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

const departments = {
  "d-rest": { to: "/guest/restaurant", image: restaurant, icon: ChefHat },
  "d-cafe": { to: "/guest/cafe", image: cafe, icon: Coffee },
  "d-lounge": { to: "/guest/lounge", image: lounge, icon: Sofa },
  "d-spa": { to: "/guest/spa", image: spa, icon: Waves },
  "d-laun": { to: "/guest/laundry", image: laundry, icon: Shirt },
  "d-recp": { to: "/guest/reception", image: lobby, icon: ConciergeBell },
  "d-halls": { to: "/guest/halls", image: halls, icon: Presentation },
} as const;

export function GuestServices() {
  const { db } = useStore();
  const { tl } = useLang();
  const hotel = useHotel();
  return <div className="guest-services-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {db.depts.filter(deptActive).map(department => {
      const entry = departments[department.id as keyof typeof departments];
      const Icon = entry?.icon ?? (department.kind === "housekeeping" ? Sparkles : Building2);
      const photo = hotelImage(hotel, `dept-${department.id}`, entry?.image ?? (department.kind === "housekeeping" ? "/service-images/housekeeping/hk-clean.jpg" : undefined));
      const content = <>
        <div className="relative aspect-[16/9] overflow-hidden bg-secondary">
          {photo ? <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none" /> : <div className="grid h-full place-items-center text-primary/50"><Icon className="h-12 w-12" /></div>}
        </div>
        <div className="flex items-center gap-3 px-5 py-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
          <h3 className="min-w-0 flex-1 break-words text-lg font-semibold leading-relaxed">{tl(department.name)}</h3>
          <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary rtl:-scale-x-100" />
        </div>
      </>;
      const className = "guest-service-card group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";
      return entry ? <Link key={department.id} to={entry.to} className={className}>{content}</Link> : <Link key={department.id} to="/guest/department/$deptId" params={{ deptId: department.id }} className={className}>{content}</Link>;
    })}
  </div>;
}
