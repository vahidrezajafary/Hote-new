/** Keep trusted amounts numeric; neutralize spreadsheet formulas in user text. */
export function financeCsv(rows: unknown[][]): string {
  const cell = (value: unknown) => {
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new Error("Invalid financial amount");
      return String(value);
    }
    let text = String(value ?? "");
    if (/^\s*[=+@\-\t\r\n]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return "\ufeff" + rows.map(row => row.map(cell).join(",")).join("\r\n");
}
