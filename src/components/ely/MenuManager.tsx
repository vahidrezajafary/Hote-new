import { NumberInput } from "@/components/ui/number-input";
import { adminText, adminTemplate } from "@/lib/admin-text";
import { useLang as useAdminLocale } from "@/lib/i18n";
import { marketRules, moneyInputValue, parseMoneyInput } from "@/lib/market";
import { FoodLibraryManager } from "./FoodLibraryManager";
import { MoneyInput } from "@/components/ely/MoneyInput";
import { useRef, useState } from "react";
import { ImagePlus, Languages, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useStore, uid } from "@/lib/store";
import { useServerFn } from "@tanstack/react-start";
import { apiTranslateMenuText } from "@/lib/api.functions";
import { useLang, isRtl, langName, type L3, type Lang } from "@/lib/i18n";
import { LangPicker } from "./LangPicker";
import { DETAILS } from "@/lib/details";
import { defaultCategory, fillLabels, IMAGE_LIMIT, IMAGE_TYPES, menuItemSchema } from "@/lib/menu-rules";
import type { MenuItem } from "@/lib/seed";
import { useMoney } from "@/lib/money";
import { ContentLanguages } from "./ContentLanguages";
import { menuLanguages } from "@/lib/language-settings";

const field = "w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm";
const empty = (): L3 => ({ en: "", ar: "", fa: "" });
const categories = ["food", "hot", "cold", "service"] as const;

export function MenuManager({ deptId }: { deptId: string }) {
 const adminLang = useAdminLocale().lang;

  const { db } = useStore();
  return ["restaurant", "cafe", "lounge"].includes(db.depts.find(d => d.id === deptId)?.kind ?? "") ? <FoodLibraryManager key={deptId} deptId={deptId} /> : <LegacyMenuManager deptId={deptId} />;
}
function LegacyMenuManager({ deptId }: { deptId: string }) {
 const adminLang = useAdminLocale().lang;

  const { db, deleteMenuItem } = useStore(); const { t, tl, lang } = useLang(); const money = useMoney();
  const ui = (fa: string, ar: string, en: string) => lang === "tr" ? adminText(lang,fa) : lang === "fa" ? fa : lang === "ar" ? ar : en;
  const dept = db.depts.find((x) => x.id === deptId);
  const [edit, setEdit] = useState<MenuItem | null>(null); const [deleting, setDeleting] = useState<MenuItem | null>(null); const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(""); const [cat, setCat] = useState<MenuItem["cat"] | "all">("all");
  const label = (c: MenuItem["cat"]) => t(c === "hot" ? "hot" : c === "cold" ? "cold" : c === "service" ? "menu_service" : "menu_food");
  const add = () => { if (!dept) return; setEdit({ id: `m-${uid()}`, deptId, cat: defaultCategory(dept.kind), name: empty(), desc: empty(), price: 0 }); };
  const all = db.menu.filter((m) => m.deptId === deptId && !m.removed);
  const cats = categories.filter((c) => all.some((m) => (m.cat ?? "food") === c));
  const q = search.trim().toLowerCase();
  const items = all.filter((m) => (cat === "all" || (m.cat ?? "food") === cat) && (!q || Object.values(m.name).some((v) => v?.toLowerCase().includes(q))));
  if (!dept) return <p className="py-10 text-center text-muted-foreground">{t("menu_empty")}</p>;
  return <div className="space-y-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div className="min-w-0"><h2 className="flex items-center gap-2 text-base font-semibold"><span className="truncate">{t("menu")} · {tl(dept.name)}</span><span className="admin-count">{all.length}</span></h2>{dept.active === false && <p className="mt-1 text-xs text-warning">{ui(adminText(adminLang,"این بخش برای مهمان خاموش است."), adminText(adminLang,"هذا القسم مخفي عن الضيوف."), "This department is hidden from guests.")}</p>}</div>
      <Button onClick={add}><Plus />{t("new_item")}</Button>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-48 flex-1 sm:max-w-xs"><Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-muted-foreground" /><input aria-label={ui(adminText(adminLang,"جستجو"), adminText(adminLang,"بحث"), "Search")} placeholder={ui(adminText(adminLang,"جستجو"), adminText(adminLang,"بحث"), "Search")} value={search} onChange={(e) => setSearch(e.target.value)} className={field + " ps-9"} /></div>
      {cats.length > 1 && (["all", ...cats] as const).map((c) => <button key={c} onClick={() => setCat(c)} className={"rounded-full border px-3 py-1.5 text-xs transition-colors " + (cat === c ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>{c === "all" ? t("all") : label(c)}</button>)}
    </div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
      {items.map((m) => <article key={m.id} className="admin-tile group flex min-w-0 flex-col overflow-hidden">
        <div className="relative">
          {m.image ? <img src={m.image} alt={tl(m.name)} loading="lazy" className="aspect-[4/3] w-full object-cover" /> : <div className="grid aspect-[4/3] w-full place-items-center bg-muted"><ImagePlus className="h-6 w-6 text-muted-foreground" /></div>}
          <span className="absolute start-2 top-2 rounded-full bg-background/85 px-2 py-0.5 text-[11px] backdrop-blur">{label(m.cat ?? "food")}</span>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-3">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{tl(m.name)}</h3>
          <div className="mt-auto flex items-center justify-between gap-1">
            <span className="truncate text-sm font-semibold text-primary">{money(m.price)}</span>
            <span className="flex shrink-0">
              <Button variant="ghost" size="icon" className="h-8 w-8" title={t("edit_details")} aria-label={`${t("edit_details")} ${tl(m.name)}`} onClick={() => setEdit(m)}><Pencil /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title={t("delete")} aria-label={`${t("delete")} ${tl(m.name)}`} onClick={() => setDeleting(m)}><Trash2 /></Button>
            </span>
          </div>
        </div>
      </article>)}
      <button onClick={add} className="admin-tile grid min-h-48 place-items-center border-dashed text-sm text-muted-foreground hover:text-primary"><span className="flex flex-col items-center gap-2"><Plus className="h-6 w-6" />{t("new_item")}</span></button>
    </div>
    {!all.length && <p className="py-4 text-center text-sm text-muted-foreground">{t("menu_empty")}</p>}
    <ContentLanguages deptId={deptId} />
    <Dialog open={Boolean(edit)} onOpenChange={(open) => !open && setEdit(null)}><DialogContent className="menu-editor-dialog max-h-[94dvh] w-[calc(100%-1rem)] overflow-y-auto p-4 sm:max-w-5xl sm:p-6">{edit && <MenuEditor key={edit.id} item={edit} close={() => setEdit(null)} />}</DialogContent></Dialog>
    <Dialog open={Boolean(deleting)} onOpenChange={(open) => !busy && !open && setDeleting(null)}><DialogContent><DialogTitle>{t("menu_delete_confirm")}</DialogTitle><DialogDescription>{deleting && tl(deleting.name)}</DialogDescription><div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setDeleting(null)}>{t("cancel")}</Button><Button variant="destructive" disabled={busy} onClick={async () => { if (!deleting) return; setBusy(true); try { await deleteMenuItem(deleting.id); setDeleting(null); } catch { toast.error(t("menu_save_error")); } finally { setBusy(false); } }}><Trash2 />{t("delete")}</Button></div></DialogContent></Dialog>
  </div>;
}

export function MenuEditor({ item, close }: { item: MenuItem; close: () => void }) {
 const adminLang = useAdminLocale().lang;

  const { db, saveMenuItem, uploadMenuImage } = useStore(); const { t, tl, lang } = useLang();
  const ui = (fa: string, en: string, ar: string) => lang === "tr" ? adminText(lang,fa) : lang === "fa" ? fa : lang === "ar" ? ar : en;
  const sourceLang = db.market?.staffLanguage ?? "fa";
  const base = item.details ?? DETAILS[item.id];
  const [draft, setDraft] = useState({ ...item, cat: item.cat ?? "food", details: { about: base?.about ?? empty(), contents: base?.contents ?? empty(), mins: base?.mins } });
  const { token } = useStore(); const translateFn = useServerFn(apiTranslateMenuText); const [translating, setTranslating] = useState(false);
  const autoTranslate = async () => {
    const fields: Record<string, string> = { name: draft.name[sourceLang] ?? "", desc: draft.desc[sourceLang] ?? "", about: draft.details.about[sourceLang] ?? "", contents: draft.details.contents[sourceLang] ?? "" };
    if (!fields["name"]?.trim()) { toast.error(t("menu_required")); return; }
    if (!token) return; setTranslating(true);
    try {
      const targets = menuLanguages(db.languages, draft.deptId);
      const r = await translateFn({ data: { token, fields, targets, sourceLang } });
      const pick = (k: string, v: L3): L3 => { const n = { ...v }; for (const [l, f] of Object.entries(r)) if (f[k]) (n as Record<string, string>)[l] = f[k]; return n; };
      setDraft((d) => ({ ...d, name: pick("name", d.name), desc: pick("desc", d.desc), details: { ...d.details, about: pick("about", d.details.about), contents: pick("contents", d.details.contents) } }));
      if (targets.filter(l => l !== sourceLang).some(l => !r[l])) toast.error(ui(adminText(adminLang,"بعضی زبان‌ها ترجمه نشدند؛ قبل از ذخیره بررسی کنید."), "Some languages were not translated; review before saving.", adminText(adminLang,"لم تترجم بعض اللغات؛ راجع قبل الحفظ.")));
      else toast.success(t("auto_translate_done"));
    } catch { toast.error(t("auto_translate_error")); } finally { setTranslating(false); }
  };
  const [price, setPrice] = useState(item.priceReviewRequired ? "" : moneyInputValue(item.price, db.market)); const [busy, setBusy] = useState(false); const [uploading, setUploading] = useState(false); const input = useRef<HTMLInputElement>(null);
  const [other, setOther] = useState<Lang>("en");
  const [showTranslations, setShowTranslations] = useState(false);
  const box = (label: string, lang: Lang, value: L3, change: (v: L3) => void, multiline: boolean) => { const v = value[lang] ?? ""; const props = { "aria-label": `${label} ${lang.toUpperCase()}`, dir: isRtl(lang) ? "rtl" as const : "ltr" as const, className: field, maxLength: 4000, value: v, onChange: (e: { target: { value: string } }) => change({ ...value, [lang]: e.target.value }) }; return multiline ? <textarea rows={3} {...props} /> : <input {...props} />; };
  const row = (label: string, value: L3, change: (v: L3) => void, multiline = false) => <fieldset className="space-y-2 border-b border-border pb-4"><legend className="mb-2 text-sm font-medium">{label}</legend><div className={showTranslations ? "grid gap-4 md:grid-cols-2" : "grid gap-4"}><label className="min-w-0 space-y-1 text-xs text-muted-foreground"><span>{langName(sourceLang)} · {ui(adminText(adminLang,"متن مرجع"), "Reference", adminText(adminLang,"المرجع"))}</span>{box(label, sourceLang, value, change, multiline)}</label>{showTranslations && <label className="min-w-0 space-y-1 text-xs text-muted-foreground"><span>{langName(other)} · {ui(adminText(adminLang,"ترجمهٔ قابل ویرایش"), "Editable translation", adminText(adminLang,"ترجمة قابلة للتعديل"))}</span>{box(label, other, value, change, multiline)}</label>}</div></fieldset>;
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) || file.size > IMAGE_LIMIT) { toast.error(t("menu_image_error")); return; }
    setUploading(true);
    try {
      // Decode and normalize pixels before upload; retain aspect ratio, strip metadata.
      const bitmap = await createImageBitmap(file); const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d"); if (!context) throw new Error("Image unavailable"); context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
      const result = await uploadMenuImage(canvas.toDataURL("image/webp", 0.9).split(",")[1] ?? "");
      setDraft((d) => ({ ...d, image: result.url, imagePath: result.path, imageRemoved: false }));
    } catch { toast.error(t("menu_save_error")); } finally { setUploading(false); if (input.current) input.current.value = ""; }
  };
  const save = async () => {
    let amount: number;
    try { amount = parseMoneyInput(price, db.market); } catch { toast.error(t("menu_required")); return; }
    const result = menuItemSchema.safeParse({ ...draft, priceIsSample: item.priceIsSample && amount===item.price, priceReviewRequired: false, name: fillLabels(draft.name), price: amount });
    if (!result.success) { toast.error(t("menu_required")); return; }
    const details = result.data.details;
    const normalized: MenuItem = { ...result.data, details: details ? { about: details.about, contents: details.contents, ...(details.mins !== undefined ? { mins: details.mins } : {}) } : undefined };
    setBusy(true); try { await saveMenuItem(normalized); toast.success(t("menu_saved")); close(); } catch { toast.error(t("menu_save_error")); } finally { setBusy(false); }
  };
  return <div className="space-y-5">
    <DialogTitle>{db.menu.some((m) => m.id === item.id) ? t("edit_details") : t("new_item")}</DialogTitle><DialogDescription className="sr-only">{t("menu")}</DialogDescription>
    <div className="flex flex-wrap items-center gap-3">
      {draft.image && <img src={draft.image} alt={tl(draft.name)} className="h-28 w-36 rounded-md border border-border object-contain" />}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void upload(e.target.files?.[0])} />
      <Button variant="outline" disabled={uploading || busy} onClick={() => input.current?.click()}>{uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}{t(uploading ? "menu_uploading" : "menu_upload")}</Button>
      {draft.image && <Button variant="ghost" size="icon" aria-label={t("remove_item")} title={t("remove_item")} disabled={busy || uploading} onClick={() => setDraft((d) => ({ ...d, image: undefined, imagePath: undefined, imageRemoved: true }))}><Trash2 /></Button>}
    </div>
    <Button variant="outline" onClick={() => setShowTranslations(v => !v)}>{showTranslations ? adminText(adminLang,"بستن ترجمه‌ها") : adminText(adminLang,"ویرایش ترجمه‌ها")}</Button>
    {showTranslations && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted p-3"><span className="text-sm font-medium">{ui(adminText(adminLang,"زبان ترجمه برای ویرایش"), "Translation to edit", adminText(adminLang,"لغة الترجمة للتعديل"))}</span><LangPicker exclude={[sourceLang]} value={other} onChange={setOther} /><Button variant="outline" disabled={translating || busy} onClick={() => void autoTranslate()}>{translating ? <Loader2 className="animate-spin" /> : <Languages />}{t("auto_translate")}</Button></div>}
    <div className="grid gap-3 sm:grid-cols-2"><label>{adminText(adminLang,"دستهٔ منو")}<input className={field} list="menu-group-options" value={draft.menuGroup ?? ""} onChange={e => setDraft({ ...draft, menuGroup: e.target.value || undefined })} /><datalist id="menu-group-options">{db.depts.find(d => d.id === draft.deptId)?.menuGroups?.map(g => <option key={g} value={g} />)}</datalist></label><label className="flex items-center gap-2"><input type="checkbox" checked={draft.active !== false} onChange={e => setDraft({ ...draft, active: e.target.checked })} />{adminText(adminLang,"فعال و قابل سفارش")}</label></div>
    {row(t("name"), draft.name, (name) => setDraft({ ...draft, name }))}
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="space-y-1 text-sm">{t("dept")}<select className={field} value={draft.deptId} onChange={(e) => setDraft({ ...draft, deptId: e.target.value })}>{db.depts.map((d) => <option key={d.id} value={d.id}>{tl(d.name)}</option>)}</select></label>
      <label className="space-y-1 text-sm">{t("category")}<select className={field} value={draft.cat} onChange={(e) => setDraft({ ...draft, cat: e.target.value as typeof draft.cat })}>{categories.map((c) => <option key={c} value={c}>{t(c === "food" ? "menu_food" : c === "service" ? "menu_service" : c)}</option>)}</select></label>
      <label className="space-y-1 text-sm">{marketRules(db.market).currency === "TRY" ? adminText(adminLang,"قیمت (TRY / لیر)") : t("price_toman")}<MoneyInput decimals={marketRules(db.market).scale > 0} className={field} value={String(price ?? "")} onValueChange={(v) => setPrice(v.slice(0, 9))} /></label>
    </div>
    {row(t("short_desc"), draft.desc, (desc) => setDraft({ ...draft, desc }), true)}
    {row(t("full_desc"), draft.details.about, (about) => setDraft({ ...draft, details: { ...draft.details, about } }), true)}
    {row(t("contents"), draft.details.contents, (contents) => setDraft({ ...draft, details: { ...draft.details, contents } }), true)}
    <div className="grid grid-cols-2 gap-3">{(["mins"] as const).map((key) => <label key={key} className="space-y-1 text-sm">{t("minutes")}<NumberInput className={field} type="number" min={0} max={100000} value={draft.details[key] ?? ""} onChange={(e) => setDraft({ ...draft, details: { ...draft.details, [key]: e.target.value === "" ? undefined : Number(e.target.value) } })} /></label>)}</div>
    <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-background py-3"><Button variant="outline" disabled={busy || uploading} onClick={close}>{t("cancel")}</Button><Button disabled={busy || uploading} onClick={() => void save()}>{busy && <Loader2 className="animate-spin" />}{t(busy ? "menu_saving" : "save")}</Button></div>
  </div>;
}