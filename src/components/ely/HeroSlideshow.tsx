import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { heroSlides } from "@/lib/hero-slides";
import { useHotel } from "@/lib/use-hotel";
import { hotelImage } from "@/lib/hotel-settings";
import lobby from "@/assets/slide-lobby-guests.jpg";
import dining from "@/assets/slide-restaurant-guests.jpg";
import spa from "@/assets/slide-spa-guests.jpg";

const IMGS = [lobby, dining, spa];

export function HeroSlideshow() {
  const { t, tl, dir } = useLang();
  const { db } = useStore();
  const hotel = useHotel();
  const SLIDES = heroSlides(db.slides).map((s, k) => ({ ...s, img: hotelImage(hotel, `slide-${k}`, IMGS[k]) }));
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = SLIDES.length;
  const go = (d: number) => setI((v) => (v + d + n) % n);
  useEffect(() => { if (paused) return; const id = setInterval(() => go(1), 6000); return () => clearInterval(id); }, [paused, i]);
  const sxRef = useRef(0);
  const Prev = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Next = dir === "rtl" ? ChevronLeft : ChevronRight;
  return (
    <section className="relative h-[62vh] min-h-[420px] overflow-hidden md:h-[78vh]"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { sxRef.current = e.touches[0]?.clientX ?? 0; }}
      onTouchEnd={(e) => { const dx = (e.changedTouches[0]?.clientX ?? 0) - sxRef.current; if (Math.abs(dx) > 40) go((dx < 0) === (dir === "ltr") ? 1 : -1); }}
      aria-roledescription="carousel">
      {SLIDES.map((s, k) => (
        <div key={k} className={`absolute inset-0 transition-opacity duration-1000 ${k === i ? "opacity-100" : "pointer-events-none opacity-0"}`} aria-hidden={k !== i}>
          {s.img && <img src={s.img} alt={tl(s.title)} width={1920} height={1088} loading={k === 0 ? "eager" : "lazy"}
            className={`absolute inset-0 h-full w-full object-cover ${k === i ? "animate-slow-zoom" : ""}`} />}
          <div className="absolute inset-0 bg-hero-fade" />
          {k === i && (
            <div className="hero-slide-copy relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-16 text-hero-foreground sm:px-6 md:pb-24">
              <p className="animate-fade-up text-sm font-semibold uppercase">{tl(s.kicker)}</p>
              <h1 className="animate-fade-up mt-3 max-w-3xl font-display text-4xl font-medium leading-[1.1] text-hero-foreground md:text-6xl" style={{ animationDelay: "120ms" }}>{tl(s.title)}</h1>
              <p className="animate-fade-up mt-4 max-w-2xl text-base text-hero-foreground md:text-lg" style={{ animationDelay: "240ms" }}>{tl(s.sub)}</p>
            </div>
          )}
        </div>
      ))}
      <button aria-label={t("page_back")} onClick={() => go(-1)} className="absolute start-4 top-1/2 hidden -translate-y-1/2 rounded-full border border-border bg-background/50 p-3 backdrop-blur transition hover:bg-background/80 md:block"><Prev className="h-5 w-5" /></button>
      <button aria-label={t("page_forward")} onClick={() => go(1)} className="absolute end-4 top-1/2 hidden -translate-y-1/2 rounded-full border border-border bg-background/50 p-3 backdrop-blur transition hover:bg-background/80 md:block"><Next className="h-5 w-5" /></button>
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
        {SLIDES.map((slide, k) => (
          <button key={k} aria-label={tl(slide.title)} onClick={() => setI(k)} className={`h-1.5 rounded-full transition-all ${k === i ? "w-10 bg-primary" : "w-4 bg-foreground/40"}`} />
        ))}
      </div>
    </section>
  );
}
