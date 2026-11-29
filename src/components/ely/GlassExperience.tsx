import {businessOf} from "@/lib/business";
import { adminText, adminTemplate } from "@/lib/admin-text";
import { useLang as useAdminLocale } from "@/lib/i18n";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useHotel } from "@/lib/use-hotel";
import { hotelImage } from "@/lib/hotel-settings";
import { cn } from "@/lib/utils";
import lobby from "@/assets/admin-sunlit-lobby.jpg";
import restaurant from "@/assets/glass-restaurant.jpg";
import cafe from "@/assets/glass-cafe.jpg";
import laundry from "@/assets/glass-laundry.jpg";
import spa from "@/assets/glass-spa.jpg";
import lounge from "@/assets/glass-lounge.jpg";
import halls from "@/assets/glass-halls.jpg";

const photos: Record<string, string> = { housekeeping: "/service-images/housekeeping/hk-clean.jpg", restaurant, cafe, laundry, spa, lounge, halls, reception: lobby, custom: lobby };
const ThemeContextKey = "ely_experience_theme";
const AppearanceContext = createContext<{ day: boolean; toggle: () => void } | null>(null);

/** Shared visual shell only: department authorization and commerce remain in their existing routes. */
export function GlassExperience({ deptId, children, className }: { deptId?: string | undefined; children: ReactNode; className?: string }) {
 const adminLang = useAdminLocale().lang;

  const { db } = useStore();
  const hotel = useHotel();
  const [day, setDay] = useState(false);
  useEffect(() => { setDay(localStorage.getItem(ThemeContextKey) !== "night"); }, []);
  const dept = db.depts.find(d => d.id === deptId);
  const fallback = photos[dept?.kind ?? "reception"] ?? lobby;
  // Explicit manager image removal/override takes precedence over installation defaults.
  const photo = deptId ? hotelImage(hotel, `dept-${deptId}`, fallback) : (photos[businessOf(db.business).kind]??lobby);
  return <AppearanceContext.Provider value={{ day, toggle: () => setDay(value => { localStorage.setItem(ThemeContextKey, value ? "night" : "day"); return !value; }) }}><div className={cn("admin-glass-page experience-page min-h-screen", day && "admin-day", className)}>
    {photo && <img key={photo} src={photo} width={1536} height={1024} alt="" aria-hidden="true" className="admin-backdrop experience-backdrop" />}
    {children}
  </div></AppearanceContext.Provider>;
}

export function ExperienceThemeButton() {


  const appearance = useContext(AppearanceContext);
  const { t } = useLang();
  if (!appearance) return null;
  const label = t("guest_theme");
  return <Button variant="outline" size="icon" onClick={appearance.toggle} title={label} aria-label={label} className="shrink-0 rounded-lg">{appearance.day ? <Moon /> : <Sun />}</Button>;
}