import { createServerFn } from "@tanstack/react-start";
import { BRAND } from "@/config/brand";
export const apiHotelIdentity = createServerFn({ method: "GET" }).handler(async () => {
  const { launchState } = await import("./launch.server");
  try { if (!(await launchState()).activated_at) return { name: "ELY", hotelName: "ELY" }; }
  catch { return { name: "ELY", hotelName: "ELY" }; }
  // Public projection only; never return accounts, orders, credentials or full configuration.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("app_config").select("data").eq("id", "main").maybeSingle();
  if (error) return { name: BRAND.name, hotelName: BRAND.hotelName };
  const row = data?.data as { hotel?: { name?: string; hotelName?: string } } | undefined;
  return { name: row?.hotel?.name || BRAND.name, hotelName: row?.hotel?.hotelName || BRAND.hotelName };
});
