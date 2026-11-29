import type { InputHTMLAttributes } from "react";

// Text input that shows digits grouped by 3 (1,450,000) while keeping a plain numeric string as value.
const toLatin = (s: string) => s.replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export const groupDigits = (v: string) => { const [i, f] = v.split("."); return (i ?? "").replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (f !== undefined ? "." + f : ""); };

export function normalizeMoneyEntry(raw: string, decimals = false): string | null {
  let text = toLatin(raw).replace(/٫/g, ".").replace(/٬/g, ",");
  if (!decimals && /[.]/.test(text)) return null;
  if (decimals) {
    // Accept Turkish decimal commas, including pasted 1.234,56, while preserving
    // the grouped display 1,234.56. A three-digit comma group remains thousands.
    const lastComma = text.lastIndexOf(",");
    if (lastComma > text.lastIndexOf(".") && /^\d{0,2}$/.test(text.slice(lastComma + 1))) {
      text = text.slice(0, lastComma).replace(/[.,]/g, "") + "." + text.slice(lastComma + 1);
    }
  }
  text = text.replace(decimals ? /[^\d.]/g : /\D/g, "");
  if ((text.match(/\./g)?.length ?? 0) > 1) return null;
  return text;
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & { value: string; onValueChange: (v: string) => void; decimals?: boolean };
export function MoneyInput({ value, onValueChange, decimals, ...rest }: Props) {
  return <input {...rest} type="text" inputMode={decimals ? "decimal" : "numeric"} dir="ltr" value={groupDigits(value)}
    onChange={e => { const next=normalizeMoneyEntry(e.target.value,decimals); if(next!==null)onValueChange(next); }} />;
}
