import {moduleEnabled} from "@/lib/business";
import { useState } from "react";
import { toast } from "sonner";
import {
  Building2,
  Plus,
  UtensilsCrossed,
  Pencil,
  Trash2,
  Save,
  ChefHat,
  Coffee,
  Shirt,
  ConciergeBell,
  Sofa,
  Waves,
  Presentation,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useStore, uid } from "@/lib/store";
import { useLang, useLang as useAdminLocale } from "@/lib/i18n";
import { adminText, adminTemplate } from "@/lib/admin-text";
import type { Dept, DeptKind } from "@/lib/seed";
import { cn } from "@/lib/utils";
const DEPT_ICONS: Record<DeptKind, LucideIcon> = { housekeeping: Building2,
  restaurant: ChefHat,
  cafe: Coffee,
  laundry: Shirt,
  reception: ConciergeBell,
  lounge: Sofa,
  spa: Waves,
  halls: Presentation,
  custom: Building2,
};
export function DepartmentsManager({ onMenu }: { onMenu: (id: string) => void }) {
  const adminLang = useAdminLocale().lang;

  const { t, tl, lang } = useLang();
  const { db, update } = useStore();
  const label = (fa: string, ar: string, en: string) =>
    lang === "tr" ? adminText(lang, fa) : lang === "fa" ? fa : lang === "ar" ? ar : en;
  const [editing, setEditing] = useState<Dept | null>(null);
  const [removing, setRemoving] = useState<Dept | null>(null);
  const sourceLang = db.market?.staffLanguage ?? "fa";
  const [n, setN] = useState<Dept["name"]>({ fa: "", en: "", ar: "" });
  const open = (d: Dept | null) => {
    setN(
      d
        ? { ...d.name, [sourceLang]: d.name[sourceLang] || tl(d.name) }
        : { fa: "", en: "", ar: "" },
    );
    setEditing(d ?? { id: "", kind: "custom", name: { en: "", ar: "", fa: "" } });
  };
  const save = () => {
    const reference = (n[sourceLang] ?? "").trim();
    if (!reference || !editing) return;
    const name = {
      ...n,
      [sourceLang]: reference,
      fa: n.fa.trim() || reference,
      en: n.en.trim() || reference,
      ar: n.ar.trim() || reference,
    };
    update((d) => ({
      ...d,
      depts: editing.id
        ? d.depts.map((x) => (x.id === editing.id ? { ...x, name } : x))
        : [...d.depts, { id: "d-" + uid(), kind: "custom", name, active: true }],
    }));
    setEditing(null);
    toast.success("✓");
  };
  const toggle = (id: string, active: boolean) =>
    update((d) => ({ ...d, depts: d.depts.map((x) => (x.id === id ? { ...x, active } : x)) }));
  const remove = () => {
    if (!removing) return;
    const id = removing.id;
    update((d) => ({
      ...d,
      depts: d.depts.filter((x) => x.id !== id),
      menu: d.menu.filter((m) => m.deptId !== id),
    }));
    setRemoving(null);
  };
  const activeN = db.depts.filter((d) => d.active !== false).length;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h2 className="admin-section-title">
            <Building2 />
            {label(
              adminText(adminLang, "بخش‌های مجموعه"),
              adminText(adminLang, "أقسام الفندق"),
              "Departments",
            )}
            <span className="admin-count">
              {activeN} / {db.depts.length}
            </span>
          </h2>
        </div>
        <Button disabled={!moduleEnabled(db.business,"custom")} onClick={() => open(null)}>
          <Plus />
          {t("new_dept")}
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {db.depts.map((d) => {
          const Icon = DEPT_ICONS[d.kind];
          const on = d.active !== false;
          const staff = db.users.filter((u) => u.deptId === d.id).length;
          const items = db.menu.filter((m) => m.deptId === d.id).length;
          return (
            <div
              key={d.id}
              className={cn("admin-tile flex flex-col gap-4 p-4", !on && "admin-tile-off")}
            >
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-lg bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="truncate font-semibold">{tl(d.name)}</div>{d.moduleEnabled===false&&<p className="text-xs text-muted-foreground">{lang==="tr"?"Bu kurulumda modül kapalı":"ماژول این بخش در تنظیمات نصب بسته است"}</p>}
                </div>
                <Switch
                  disabled={d.moduleEnabled===false}
                  checked={on}
                  onCheckedChange={(v) => toggle(d.id, v)}
                  aria-label={adminTemplate(
                    adminLang,
                    "{0} · {1}",
                    label("نمایش برای مهمان", "إظهار للضيوف", "Visible to guests"),
                    tl(d.name),
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-md bg-muted px-3 py-2">
                  <div className="text-muted-foreground">{t("role_staff")}</div>
                  <div className="mt-0.5 text-base font-semibold tabular-nums">{staff}</div>
                </div>
                <div className="rounded-md bg-muted px-3 py-2">
                  <div className="text-muted-foreground">{t("menu")}</div>
                  <div className="mt-0.5 text-base font-semibold tabular-nums">{items}</div>
                </div>
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">
                  {on
                    ? label(
                        adminText(adminLang, "فعال برای مهمان"),
                        adminText(adminLang, "مرئي للضيوف"),
                        "Visible to guests",
                      )
                    : label(
                        adminText(adminLang, "پنهان از مهمان"),
                        adminText(adminLang, "مخفي عن الضيوف"),
                        "Hidden from guests",
                      )}
                </span>
                <span className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    title={t("menu")}
                    aria-label={`${t("menu")} ${tl(d.name)}`}
                    onClick={() => onMenu(d.id)}
                  >
                    <UtensilsCrossed />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={t("edit_details")}
                    aria-label={`${t("edit_details")} ${tl(d.name)}`}
                    onClick={() => open(d)}
                  >
                    <Pencil />
                  </Button>
                  {d.kind === "custom" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      title={t("delete")}
                      aria-label={`${t("delete")} ${tl(d.name)}`}
                      onClick={() => setRemoving(d)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>{editing?.id ? t("edit_details") : t("new_dept")}</DialogTitle>
          <DialogDescription>
            {adminLang === "tr"
              ? "Misafirlere gösterilen bölüm adı."
              : "نامی که مدیر، کارکنان و مهمان فارسی‌زبان می‌بینند."}
          </DialogDescription>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <label className="block space-y-1 text-sm">
              <span>{t("name")}</span>
              <Input
                required
                maxLength={80}
                value={n[sourceLang] ?? ""}
                onChange={(e) => setN({ ...n, [sourceLang]: e.target.value })}
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={!(n[sourceLang] ?? "").trim()}>
                <Save />
                {t("save")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>
            {t("delete")} · {removing && tl(removing.name)}
          </DialogTitle>
          <DialogDescription>
            {label(
              adminText(
                adminLang,
                "این بخش و همهٔ اقلام منوی آن حذف می‌شوند. سفارش‌ها و گزارش‌های قبلی باقی می‌مانند.",
              ),
              adminText(
                adminLang,
                "سيُحذف هذا القسم وجميع عناصر قائمته. تبقى الطلبات والتقارير السابقة.",
              ),
              "This department and all of its menu items will be removed. Past orders and reports remain.",
            )}
          </DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRemoving(null)}>
              {t("cancel")}
            </Button>
            <Button variant="destructive" onClick={remove}>
              <Trash2 />
              {t("delete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
