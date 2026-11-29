import { businessOf } from "@/lib/business";
import { hotelPageHead } from "@/lib/page-head";
import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LogIn, LayoutDashboard } from "lucide-react";
import { Logo } from "@/components/ely/Logo";
import { LangSwitch } from "@/components/ely/LangSwitch";
import { GuestServices } from "@/components/ely/GuestServices";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { useHotel } from "@/lib/use-hotel";
import { homeFor } from "./login";
import { HeroSlideshow } from "@/components/ely/HeroSlideshow";
import { SupportDock } from "@/components/ely/SupportDock";
import { GlassExperience, ExperienceThemeButton } from "@/components/ely/GlassExperience";

export const Route = createFileRoute("/")({
  loader: () => apiHotelIdentity(),
  head: ({ loaderData }) => hotelPageHead("Services in your language", "Explore our menus and services, order and contact our team in your own language.", loaderData?.name),
  component: Portal,
});

function Portal() {
  const hotel = useHotel();
  const { t, tl } = useLang();
  const { user } = useAuth();
  const { db } = useStore();
  return <GlassExperience className="portal-experience">
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex min-h-[76px] max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Logo />
        <div className="flex items-center gap-2">
          <ExperienceThemeButton />
          <LangSwitch />
          {user ? <Link to={homeFor(user)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><LayoutDashboard className="h-4 w-4" />{t("my_panel")}</Link> : <Link to="/login" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><LogIn className="h-4 w-4 rtl:rotate-180" />{t("nav_login")}</Link>}
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      {businessOf(db.business).kind === "hotel" ? <HeroSlideshow /> : <div className="mb-9 border-b border-border pb-8">
        <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{hotel.hotelName}</h1>
      </div>}
      <section className="py-6 sm:py-9" aria-labelledby="guest-services-title">
        <h2 id="guest-services-title" className="mb-5 text-2xl font-semibold tracking-tight">{t("guest_home_sub")}</h2>
        <GuestServices />
      </section>
    </main>
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-7 text-sm leading-relaxed text-muted-foreground">
        <span>© {new Date().getFullYear()} {hotel.hotelName}</span>
        {hotel.footer && <p>{tl({ fa: hotel.footer, en: "", ar: "" })}</p>}
      </div>
    </footer>
    {(!user || user.role === "guest") && <SupportDock />}
  </GlassExperience>;
}
