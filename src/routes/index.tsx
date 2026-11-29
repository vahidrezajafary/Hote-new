import {businessOf} from "@/lib/business";
import { hotelPageHead } from "@/lib/page-head";
import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChefHat, Coffee, ConciergeBell, Shirt, Sofa, Waves, Presentation, LogIn, LayoutDashboard, Building2 } from "lucide-react";
import { Logo } from "@/components/ely/Logo";
import { LangSwitch } from "@/components/ely/LangSwitch";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { deptActive } from "@/lib/seed";
import { useHotel } from "@/lib/use-hotel";
import { hotelImage } from "@/lib/hotel-settings";
import { homeFor } from "./login";
import { HeroSlideshow } from "@/components/ely/HeroSlideshow";
import { SupportDock } from "@/components/ely/SupportDock";
import { GlassExperience, ExperienceThemeButton } from "@/components/ely/GlassExperience";
import lobby from "@/assets/hero-lobby.jpg";
import restaurant from "@/assets/dept-restaurant.jpg";
import cafe from "@/assets/dept-cafe.jpg";
import laundry from "@/assets/dept-laundry.jpg";
import lounge from "@/assets/dept-lounge.jpg";
import spa from "@/assets/dept-spa.jpg";
import halls from "@/assets/dept-halls.jpg";

export const Route = createFileRoute("/")({
  loader: () => apiHotelIdentity(),
  head: ({ loaderData }) => hotelPageHead("Services in your language", "Explore our menus and services, order and contact our team in your own language.", loaderData?.name),
  component: Portal,
});

function Portal() {
  const hotel = useHotel();
  const { t, tl } = useLang(); const { user } = useAuth(); const { db } = useStore();
  const name = (id: string) => tl(db.depts.find((d) => d.id === id)?.name);
  const tiles = [
    { id: "d-rest", to: "/guest/restaurant" as const, img: restaurant, icon: ChefHat, n: name("d-rest") },
    { id: "d-cafe", to: "/guest/cafe" as const, img: cafe, icon: Coffee, n: name("d-cafe") },
    { id: "d-lounge", to: "/guest/lounge" as const, img: lounge, icon: Sofa, n: name("d-lounge") },
    { id: "d-spa", to: "/guest/spa" as const, img: spa, icon: Waves, n: name("d-spa") },
    { id: "d-laun", to: "/guest/laundry" as const, img: laundry, icon: Shirt, n: name("d-laun") },
    { id: "d-recp", to: "/guest/reception" as const, img: lobby, icon: ConciergeBell, n: name("d-recp") },
    { id: "d-halls", to: "/guest/halls" as const, img: halls, icon: Presentation, n: name("d-halls") },
  ].filter((d) => deptActive(db.depts.find((x) => x.id === d.id)));
  return (
    <GlassExperience className="portal-experience">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-4"><Logo /><span className="hidden text-sm text-muted-foreground md:inline">{hotel.hotelName}</span></div>
          <div className="flex items-center gap-2 sm:gap-3">
            <ExperienceThemeButton />
            <LangSwitch />
            {user ? (
              <Link to={homeFor(user)} className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-gold"><LayoutDashboard className="h-4 w-4" />{t("my_panel")}</Link>
            ) : (
              <Link to="/login" className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-gold"><LogIn className="h-4 w-4 rtl:rotate-180" />{t("nav_login")}</Link>
            )}
          </div>
        </div>
      </header>

      {businessOf(db.business).kind==="hotel"?<HeroSlideshow />:<section className="mx-auto max-w-7xl px-6 pt-14 pb-6"><p className="text-primary font-medium">{db.depts.filter(deptActive).map(d=>tl(d.name)).join(" · ")}</p><h1 className="mt-4 text-4xl md:text-6xl font-display leading-tight">{hotel.hotelName}</h1><p className="mt-4 text-lg text-muted-foreground">{t("guest_home_sub")}</p></section>}

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tiles.map((d, i) => (
            <Link key={d.to} to={d.to} className="animate-fade-up group relative h-60 overflow-hidden rounded-3xl border border-border md:h-72" style={{ animationDelay: `${i * 80}ms` }}>
              {hotelImage(hotel, `dept-${d.id}`, d.img) && <img src={hotelImage(hotel, `dept-${d.id}`, d.img)} alt={d.n} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.5s] group-hover:scale-110" />}
              <div className="absolute inset-0 bg-hero-fade" />
              <div className="absolute bottom-0 start-0 flex items-center gap-3 p-6"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold text-primary-foreground shadow-gold"><d.icon /></span><span className="font-display text-2xl">{d.n}</span></div>
            </Link>
          ))}
          {db.depts.filter((d) => (d.kind === "custom" || d.kind === "housekeeping") && deptActive(d)).map((d) => (
            <Link key={d.id} to="/guest/department/$deptId" params={{ deptId: d.id }} className="group relative flex h-60 items-end overflow-hidden rounded-3xl border border-border bg-card p-6 md:h-72">
              {hotelImage(hotel, `dept-${d.id}`, "") && <img src={hotelImage(hotel, `dept-${d.id}`, "")} alt={tl(d.name)} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.5s] group-hover:scale-110" />}
              <div className="absolute inset-0 bg-hero-fade" />
              <span className="relative flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold text-primary-foreground shadow-gold"><Building2 /></span><span className="font-display text-2xl">{tl(d.name)}</span></span>
            </Link>
          ))}
        </div>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground md:flex-row">
          <span>© 2026 {hotel.hotelName}{hotel.footer && <p>{tl({fa:hotel.footer,en:"",ar:""})}</p>}</span>
        </div>
      </footer>
      {(!user || user.role === "guest") && <SupportDock />}
    </GlassExperience>
  );
}
