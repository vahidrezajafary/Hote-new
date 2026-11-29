import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { heroSlides } from "@/lib/hero-slides";
import { useHotel } from "@/lib/use-hotel";
import { hotelImage } from "@/lib/hotel-settings";
import lobby from "@/assets/slide-lobby-guests.jpg";
import dining from "@/assets/slide-restaurant-guests.jpg";
import spa from "@/assets/slide-spa-guests.jpg";

const images = [lobby, dining, spa];

export function HeroSlideshow() {
  const { t, tl, dir } = useLang();
  const { db } = useStore();
  const hotel = useHotel();
  const slides = heroSlides(db.slides);
  const [index, setIndex] = useState(0);
  const slide = slides[index] ?? slides[0];
  if (!slide) return null;
  const photo = hotelImage(hotel, `slide-${index}`, images[index]);
  const Prev = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Next = dir === "rtl" ? ChevronLeft : ChevronRight;
  return <section className="guest-hero grid overflow-hidden rounded-3xl border border-border bg-card md:grid-cols-2" aria-label={hotel.hotelName}>
    <div className="flex flex-col justify-center px-6 py-8 sm:p-9 lg:p-12">
      <p className="mb-4 text-sm font-medium text-primary">{hotel.hotelName}</p>
      <h1 className="text-3xl font-semibold leading-tight tracking-tight lg:text-4xl">{tl(slide.title)}</h1>
      <p className="mt-4 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">{tl(slide.sub)}</p>
      <div className="mt-7 flex items-center gap-2">
        <button aria-label={t("page_back")} onClick={() => setIndex(value => (value - 1 + slides.length) % slides.length)} className="grid h-11 w-11 place-items-center rounded-full border border-border bg-background transition-colors hover:border-primary hover:text-primary"><Prev className="h-4 w-4" /></button>
        <button aria-label={t("page_forward")} onClick={() => setIndex(value => (value + 1) % slides.length)} className="grid h-11 w-11 place-items-center rounded-full border border-border bg-background transition-colors hover:border-primary hover:text-primary"><Next className="h-4 w-4" /></button>
        <div className="ms-3 flex gap-2">{slides.map((entry, position) => <button key={position} aria-label={tl(entry.title)} aria-pressed={position === index} onClick={() => setIndex(position)} className="grid h-11 w-6 place-items-center"><span className={position === index ? "h-1.5 w-6 rounded-full bg-primary" : "h-1.5 w-1.5 rounded-full bg-border"} /></button>)}</div>
      </div>
    </div>
    {photo && <div className="min-h-48 md:min-h-80"><img src={photo} alt={tl(slide.kicker)} width={960} height={720} loading="eager" decoding="async" className="h-52 w-full object-cover md:h-full" /></div>}
  </section>;
}
