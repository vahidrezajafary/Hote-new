import { useStore } from "./store";
import { hotelSettings } from "./hotel-settings";
export function useHotel() { return hotelSettings(useStore().db.hotel); }