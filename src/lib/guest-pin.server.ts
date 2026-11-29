import { createHmac, randomInt } from "node:crypto";
export function memorablePin(){const a=String(randomInt(1,10));let b=String(randomInt(0,9));if(b>=a)b=String(Number(b)+1);return [a+a+b+b,a+b+a+b,a+b+b+a][randomInt(3)]!;}
export function normalizeDigits(s:string){return s.replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));}
function mac(value:string){const key=process.env["AI_SETTINGS_ENCRYPTION_KEY"];if(!key)throw Error("encryption_unavailable");return createHmac("sha256",key).update(value).digest("hex");}
// The four-digit PIN never becomes a directly guessable managed-Auth password.
// All room logins pass through the rate-limited hotel endpoint.
export function authPassword(stay:string,pin:string){return mac("ely-guest-auth:"+stay+":"+pin);}
export function pinFingerprint(pin:string){return mac("ely-guest-pin:"+pin);}
