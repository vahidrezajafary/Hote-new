import * as Flags from "country-flag-icons/react/3x2";

/** Local SVG artwork, not regional-indicator emoji (unsupported on Windows). */
export function CountryFlag({ country, label, className = "" }: { country: string; label?: string; className?: string }) {
  const Flag = Flags[country as keyof typeof Flags];
  if (!Flag) return null;
  return <Flag className={`country-flag ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}