import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";
import { useHotel } from "@/lib/use-hotel";
import { hotelImage } from "@/lib/hotel-settings";

export function BrandFavicon() {
  const hotel = useHotel();
  const location = useLocation();
  const logo = hotelImage(hotel, "logo");
  useEffect(() => {
    const initial = Array.from(hotel.name || "ELY")[0]!.replace(/[<>&"']/g, "");
    const fallback = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#087c68"/><text x="32" y="44" text-anchor="middle" font-family="sans-serif" font-size="40" fill="white">${initial}</text></svg>`)}`;
    const links = [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"],link[rel="shortcut icon"]')];
    if (!links.length) {
      const link = document.createElement("link"); link.rel = "icon";
      document.head.appendChild(link); links.push(link);
    }
    for (const link of links) {
      link.removeAttribute("type"); link.removeAttribute("sizes");
      link.href = logo || fallback;
    }
  }, [logo, hotel.name, location.href]);
  return null;
}

