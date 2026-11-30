import { NATIONALITIES, nationalityLanguage } from "./guest-nationality";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { accommodationInput, isoDay, type AccommodationData } from "./accommodation";
import { currentOccupancy } from "./occupancy";
async function actor(token: string) {
  const { accountForToken } = await import("./accounts.server");
  const u = await accountForToken(token);
  if (!u || u.role === "guest") throw Error("Forbidden");
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  return { u, sb };
}
export const apiCurrentOccupancy = createServerFn({method:"POST"})
  .inputValidator((d:unknown)=>z.object({token:z.string().min(1).max(10000)}).parse(d))
  .handler(async({data})=>{
    const {u,sb}=await actor(data.token);
    if(u.role!=="admin")throw Error("Forbidden");
    const result=await sb.from("hotel_stays" as never).select("room_id,party_size,status").eq("status","checked_in");
    if(result.error)throw Error("rooms_unavailable");
    return currentOccupancy(result.data as unknown as {room_id:string;party_size:number;status:string}[]);
  });
export const apiDirtyRooms = createServerFn({method:"POST"})
  .inputValidator((d:unknown)=>z.object({token:z.string().min(1).max(10000)}).parse(d))
  .handler(async({data})=>{
    const {u,sb}=await actor(data.token);
    if(u.role!=="admin")throw Error("Forbidden");
    const result=await sb.from("hotel_rooms" as never).select("id,number").eq("active",true).eq("condition","dirty");
    if(result.error)throw Error("rooms_unavailable");
    return result.data as unknown as {id:string;number:string}[];
  });
export const apiAccommodationLoad = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ token: z.string().min(1).max(10000), from: isoDay, to: isoDay }).parse(d),
  )
  .handler(async ({ data }): Promise<AccommodationData> => {
    const { u, sb } = await actor(data.token);
    const r = await sb.rpc(
      "hotel_accommodation_snapshot" as never,
      { p_actor: u.id, p_from: data.from, p_to: data.to } as never,
    );
    if (r.error) throw Error(r.error.message);
    const snapshot = r.data as unknown as AccommodationData;
    if (snapshot.canClean && !snapshot.canManage) {
      // Housekeeping needs occupancy dates. Keep names, contacts and stay records private.
      const dates = await sb.from("hotel_stays" as never).select("room_id,status,arrival,departure").in("status",["reserved","checked_in"]).lte("arrival",snapshot.today);
      if (dates.error) throw Error("rooms_unavailable");
      const rows = dates.data as unknown as {room_id:string;status:string;arrival:string;departure:string}[];
      snapshot.rooms = snapshot.rooms.map(room => {
        const current=rows.find(s=>s.room_id===room.id && s.status==="checked_in");
        return {...room,...(current?{currentDeparture:current.departure}:{}), reservedToday:rows.some(s=>s.room_id===room.id && s.status==="reserved" && s.departure>snapshot.today)};
      });
    }
    return snapshot;
  });
export const apiAccommodationAction = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => accommodationInput.parse(d))
  .handler(async ({ data }) => {
    const { u, sb } = await actor(data.token);
    if (data.action === "save_stay") {
      const identity=z.object({nationality:z.string().refine(c=>NATIONALITIES.includes(c)),document_type:z.enum(["passport","id_card"]),document_number:z.string().trim().min(1).max(80)}).parse(data.data);
      data.data={...data.data,...identity,guest_language:nationalityLanguage(identity.nationality)};
    }
    const r = await sb.rpc(
      "hotel_accommodation_action" as never,
      {
        p_actor: u.id,
        p_request: data.requestId,
        p_action: data.action,
        p_data: data.data,
      } as never,
    );
    if (r.error) throw Error(r.error.message);
    return { ok: true, result: r.data };
  });
