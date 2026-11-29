import { useCallback, useEffect, useMemo, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";
import type { MenuItem } from "@/lib/seed";
import { cn } from "@/lib/utils";

// Visual-only strip: 2 photos side by side on phones, 3 on larger screens.
export function DepartmentSlideshow({ items }: { items: MenuItem[] }) {
  const { t, tl, dir } = useLang();
  // Start with items 4, 6, 8 (phones open on 6, 8) so the strip doesn't mirror the first menu cards;
  // every other item follows, and newly added menu items join automatically.
  const slides = useMemo(() => {
    const all = items.filter((item) => item.image).slice(0, 9);
    const lead = [3, 5, 7].filter((i) => i < all.length);
    return [...lead.map((i) => all[i] as MenuItem), ...all.filter((_, i) => !lead.includes(i))];
  }, [items]);
  const many = slides.length > 3;
  const basis = slides.length === 1 ? "flex-[0_0_100%]" : slides.length === 2 ? "flex-[0_0_50%]" : "flex-[0_0_50%] sm:flex-[0_0_33.333%]";
  const [viewportRef, carousel] = useEmblaCarousel({ loop: many, direction: dir, align: "start", containScroll: "trimSnaps" });
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(true);
  const [interacting, setInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const sync = useCallback(() => setIndex(carousel?.selectedScrollSnap() ?? 0), [carousel]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!carousel) return;
    sync();
    carousel.on("select", sync).on("reInit", sync);
    return () => { carousel.off("select", sync).off("reInit", sync); };
  }, [carousel, sync]);
  const slideKey = slides.map((s) => s.id + s.image).join("|");
  useEffect(() => {
    if (!carousel) return;
    carousel.reInit();
    if (window.matchMedia("(max-width: 639px)").matches && slides.length > 2) carousel.scrollTo(1, true);
  }, [carousel, slideKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!carousel || !many || paused || interacting || reducedMotion) return;
    const timer = window.setInterval(() => carousel.scrollNext(), 5000);
    return () => window.clearInterval(timer);
  }, [carousel, paused, interacting, reducedMotion, many, index]);

  if (!slides.length) return null;
  const Prev = dir === "rtl" ? ArrowRight : ArrowLeft;
  const Next = dir === "rtl" ? ArrowLeft : ArrowRight;
  return (
    <section aria-label={t("menu")} aria-roledescription="carousel" className="relative mt-4 overflow-hidden bg-card"
      onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false); }}>
      <div ref={viewportRef} className="overflow-hidden">
        <div className="flex touch-pan-y">
          {slides.map((item, i) => (
            <div key={item.id} className={cn("min-w-0 shrink-0 px-1", basis)} aria-hidden={i < index || i > index + 2}>
              <div className="h-[120px] overflow-hidden rounded-2xl border border-border/60 sm:h-[160px] lg:h-[180px]">
                <img src={item.image} alt={tl(item.name)} loading={i < 3 ? "eager" : "lazy"} decoding="async" className="h-full w-full object-cover" />
              </div>
            </div>
          ))}
        </div>
      </div>
      {slides.length > 1 && <div className="mt-1 flex h-9 items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2" dir="ltr">
          <span className="text-xs tabular-nums text-muted-foreground">{index + 1} / {slides.length}</span>
          <div className="flex gap-1" aria-hidden="true">{slides.slice(Math.max(0, index - 2), Math.max(0, index - 2) + 5).map((item) => <span key={item.id} className={cn("h-1 rounded-full", item.id === slides[index]?.id ? "w-6 bg-primary" : "w-2 bg-muted-foreground/40")} />)}</div>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={dir === "rtl" ? "→" : "←"} onClick={() => carousel?.scrollPrev()}><Prev /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={paused ? "▶" : "Ⅱ"} aria-pressed={paused} onClick={() => setPaused((value) => !value)}>{paused ? <Play /> : <Pause />}</Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={dir === "rtl" ? "←" : "→"} onClick={() => carousel?.scrollNext()}><Next /></Button>
        </div>
      </div>}
    </section>
  );
}
