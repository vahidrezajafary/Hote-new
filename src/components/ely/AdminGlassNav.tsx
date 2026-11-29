import { adminText, adminTemplate } from "@/lib/admin-text";
import { useLang as useAdminLocale } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type AdminNavItem = { id: string; label: string; icon: LucideIcon };
export type AdminNavGroup = { id: string; label: string; icon: LucideIcon; items: AdminNavItem[] };

export function AdminGlassNav({ groups, active, onSelect }: {
  groups: AdminNavGroup[];
  active: string;
  onSelect: (id: string) => void;
}) {
 const adminLang = useAdminLocale().lang;

  const { lang } = useLang();
  const activeGroup = groups.find(group => group.items.some(item => item.id === active));
  const section = activeGroup && activeGroup.items.length > 1 ? activeGroup.id : null;
  const [expanded, setExpanded] = useState<string | null>(section ?? "requests");
  const [compact, setCompact] = useState(false);
  useEffect(() => { if (section) setExpanded(section); }, [section]);
  const navLabel = (adminLang === "tr" ? adminText(adminLang, "منوی مدیریت") : lang === "fa" ? "منوی مدیریت" : lang === "ar" ? "قائمة الإدارة" : "Admin menu");
  const toggleLabel = (adminLang === "tr" ? adminText(adminLang, "تغییر اندازه منو") : lang === "fa" ? "تغییر اندازه منو" : lang === "ar" ? "تغيير حجم القائمة" : "Resize menu");

  return <>
    <label className="glass flex min-w-0 items-center gap-3 rounded-lg px-3 py-2 md:hidden">
      <Menu className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <select aria-label={navLabel} value={active} onChange={e => onSelect(e.target.value)}
        className="h-9 min-w-0 flex-1 rounded-md bg-background px-2 text-sm font-medium">
        {groups.map(group => group.items.length === 1
          ? <option key={group.id} value={group.items[0]!.id}>{group.label}</option>
          : <optgroup key={group.id} label={group.label}>{group.items.map(item =>
            <option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>)}
      </select>
    </label>
    <aside className={cn("admin-nav glass hidden md:block", compact && "admin-nav-mini")}>
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        {!compact && <span className="px-2 text-sm font-semibold">{navLabel}</span>}
        <Button variant="ghost" size="icon" aria-label={toggleLabel} title={toggleLabel} onClick={() => setCompact(!compact)}>
          {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
      </div>
      <nav className="mt-3 space-y-1" aria-label={navLabel}>
        {groups.map(group => {
          const direct = group.items.length === 1 ? group.items[0] : undefined;
          const open = !compact && expanded === group.id;
          const selected = activeGroup?.id === group.id;
          const panelId = `admin-nav-${group.id}`;
          return <div key={group.id}>
            <Button variant="ghost" title={group.label} aria-label={group.label}
              className={cn("admin-group w-full justify-start", selected && (!open || direct) && "admin-nav-selected")}
              aria-current={direct && selected ? "page" : undefined}
              aria-expanded={direct ? undefined : open} aria-controls={direct ? undefined : panelId}
              onClick={() => {
                if (direct) { onSelect(direct.id); return; }
                setCompact(false);
                setExpanded(open ? null : group.id);
              }}>
              <group.icon />{!compact && <><span className="flex-1 text-start">{group.label}</span>
                {!direct && <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />}</>}
            </Button>
            {!direct && <div id={panelId} hidden={!open} className="ms-4 mt-1 space-y-0.5 border-s border-border ps-2">
              {group.items.map(item => <Button key={item.id} variant="ghost" onClick={() => onSelect(item.id)}
                aria-current={active === item.id ? "page" : undefined}
                className={cn("admin-nav-item w-full justify-start", active === item.id && "admin-nav-selected")}>
                <item.icon /><span>{item.label}</span>
              </Button>)}
            </div>}
          </div>;
        })}
      </nav>
    </aside>
  </>;
}
