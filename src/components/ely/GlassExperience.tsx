import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const ThemeContextKey = "ely_experience_theme";
const AppearanceContext = createContext<{ day: boolean; toggle: () => void } | null>(null);

/** Shared visual shell only: department authorization and commerce remain in their existing routes. */
export function GlassExperience({ deptId, children, className }: { deptId?: string | undefined; children: ReactNode; className?: string }) {


  const [day, setDay] = useState(true);
  useEffect(() => { setDay(localStorage.getItem(ThemeContextKey) !== "night"); }, []);
  useEffect(() => { document.documentElement.classList.toggle("dark", !day); return () => document.documentElement.classList.remove("dark"); }, [day]);
  return <AppearanceContext.Provider value={{ day, toggle: () => setDay(value => { localStorage.setItem(ThemeContextKey, value ? "night" : "day"); return !value; }) }}><div className={cn("admin-glass-page experience-page min-h-screen", day && "admin-day", className)}>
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