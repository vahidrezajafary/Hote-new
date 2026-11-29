import { LANGS, type Lang } from "@/lib/i18n";
import { CountryFlag } from "./CountryFlag";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

/** Flag dropdown for choosing which translation to view/edit; Persian is the reference and excluded by default. */
export function LangPicker({ value, onChange, exclude = ["fa"] }: { value: Lang; onChange: (l: Lang) => void; exclude?: Lang[] }) {
  const cur = LANGS.find((l) => l.code === value) ?? { country: "GB", label: "English" };
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Lang)}>
      <SelectTrigger className="h-9 w-52" aria-label="Language"><div className="flex min-w-0 items-center gap-2"><CountryFlag country={cur.country} className="h-3.5 w-5 shrink-0 rounded-sm" /><span className="truncate">{cur.label}</span></div></SelectTrigger>
      <SelectContent className="max-h-80">
        {LANGS.filter((l) => !exclude.includes(l.code)).map((l) => (
          <SelectItem key={l.code} value={l.code}><span className="flex items-center gap-2"><CountryFlag country={l.country} className="h-3.5 w-5 rounded-sm" />{l.label}</span></SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
