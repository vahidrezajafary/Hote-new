import { useEffect, useRef, useState } from "react";
import { Building2, ImagePlus, Images, Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import restaurant from "@/assets/dept-restaurant.jpg";
import cafe from "@/assets/dept-cafe.jpg";
import laundry from "@/assets/dept-laundry.jpg";
import lobby from "@/assets/hero-lobby.jpg";
import lounge from "@/assets/dept-lounge.jpg";
import spa from "@/assets/dept-spa.jpg";
import halls from "@/assets/dept-halls.jpg";
import { hotelSettings, hotelSettingsSchema, type HotelSettings, type HotelMedia } from "@/lib/hotel-settings";

export function HotelMediaEditor({ label, value, onChange, fallback }: { label: string; value?: HotelMedia | undefined; onChange: (v: HotelMedia) => void; fallback?: string | undefined }) {
  const { uploadMenuImage } = useStore(); const { t } = useLang(); const input = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false);
  async function upload(file?: File) { if (!file) return; setBusy(true); try {
    if (file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Invalid image");
    const bitmap = await createImageBitmap(file); const canvas = document.createElement("canvas"); const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height)); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Image unavailable"); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    const result = await uploadMenuImage(canvas.toDataURL("image/webp", .9).split(",")[1] ?? ""); onChange({ path: result.path, url: result.url });
  } catch { toast.error(t("menu_save_error")); } finally { setBusy(false); if (input.current) input.current.value = ""; } }
  const shown = value?.removed ? undefined : value?.url || fallback;
  return <div className="admin-tile flex min-w-0 flex-col gap-2 p-3">
    <div className="truncate text-sm font-medium">{label}</div>
    {shown ? <img src={shown} alt={label} className="aspect-[4/3] w-full rounded-md bg-muted object-cover" /> : <div className="grid aspect-[4/3] w-full place-items-center rounded-md bg-muted text-xs text-muted-foreground"><ImagePlus className="h-6 w-6" /></div>}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => void upload(e.target.files?.[0])} />
    <div className="flex items-center gap-1"><Button size="sm" variant="outline" className="flex-1" disabled={busy} onClick={() => input.current?.click()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}{t("menu_upload")}</Button><Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" disabled={busy} title={t("remove_item")} aria-label={`${t("remove_item")} ${label}`} onClick={() => onChange({ removed: true })}><Trash2 className="h-4 w-4" /></Button></div>
  </div>;
}
const DEPT_IMAGES: Record<string, string> = { "d-rest": restaurant, "d-cafe": cafe, "d-laun": laundry, "d-recp": lobby, "d-lounge": lounge, "d-spa": spa, "d-halls": halls };
export function HotelSettingsTab() {
  const { db, saveHotelSettings } = useStore(); const { t, tl } = useLang(); const [draft, setDraft] = useState<HotelSettings>(() => hotelSettings(db.hotel)); const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (!dirty) setDraft(hotelSettings(db.hotel)); }, [db.hotel, dirty]);
  const fields = ["name", "hotelName", "email", "phone", "address", "footer"] as const;
  const save = async () => { if (!hotelSettingsSchema.safeParse(draft).success) { toast.error(t("menu_save_error")); return; } setBusy(true); try { await saveHotelSettings(draft); setDirty(false); toast.success(t("menu_saved")); } catch { toast.error(t("menu_save_error")); } finally { setBusy(false); } };
  const media = (key: string, label: string, fallback?: string) => <HotelMediaEditor key={key} label={label} fallback={fallback} value={draft.media[key]} onChange={m => { setDirty(true); setDraft(v => ({ ...v, media: { ...v.media, [key]: m } })); }} />;
  return <div className="space-y-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="admin-section-title min-w-0"><Building2 /><span className="truncate">{t("hotel_settings")}</span></h2><Button disabled={busy || !dirty} onClick={() => void save()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{t("save")}</Button></div>
    <section className="admin-tile grid gap-4 p-4 sm:grid-cols-2">{fields.map(key => <label key={key} className={"space-y-2 text-sm " + (key === "address" || key === "footer" ? "sm:col-span-2" : "")}><span className="text-muted-foreground">{t(`hotel_${key}`)}</span><Input value={draft[key]} maxLength={key === "address" ? 500 : key === "footer" ? 300 : 200} dir={key === "email" || key === "phone" ? "ltr" : "auto"} onChange={e => { setDirty(true); setDraft(v => ({ ...v, [key]: e.target.value })); }} /></label>)}</section>
    <section className="space-y-3"><h3 className="admin-section-title"><Images />{t("hotel_logo")} · {t("departments")}</h3>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{media("logo", t("hotel_logo"))}{db.depts.map(dept => media(`dept-${dept.id}`, tl(dept.name), DEPT_IMAGES[dept.id]))}</div>
    </section>
  </div>;
}