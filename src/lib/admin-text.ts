import translations from "./admin-tr.json";
const tr = translations as Record<string,string>;
export function adminText(lang:string,text:string):string { return lang === "tr" ? tr[text] ?? text : text; }
export function adminTemplate(lang:string,pattern:string,...values:unknown[]):string {
 return adminText(lang,pattern).replace(/\{(\d+)\}/g,(_m,n)=>adminText(lang,String(values[Number(n)]??"")));
}
