import { Link } from "@tanstack/react-router";
import { useHotel } from "@/lib/use-hotel";
import { hotelImage } from "@/lib/hotel-settings";

export function Logo() {
  const hotel = useHotel(); const logo = hotelImage(hotel, "logo");
  return (
    <Link to="/" className="group flex items-center gap-2.5" dir="ltr">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold font-display text-lg font-bold text-primary-foreground shadow-gold transition-transform group-hover:rotate-6">
        {logo ? <img src={logo} alt={hotel.name} className="h-full w-full rounded-md object-contain" /> : hotel.name[0]}
      </span>
      <span className="max-w-48 truncate font-display text-2xl font-semibold text-foreground">{hotel.name}</span>
    </Link>
  );
}
