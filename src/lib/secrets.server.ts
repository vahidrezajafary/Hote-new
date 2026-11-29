export type SecretBox={iv:number[];bytes:number[]};
async function key(usage:KeyUsage){
 const secret=process.env["AI_SETTINGS_ENCRYPTION_KEY"];
 if(!secret)throw Error("encryption_unavailable");
 return crypto.subtle.importKey("raw",await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret)),"AES-GCM",false,[usage]);
}
export async function seal(value:string):Promise<SecretBox>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv:[...iv],bytes:[...new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await key("encrypt"),new TextEncoder().encode(value)))]};}
export async function unseal(box:SecretBox){return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:new Uint8Array(box.iv)},await key("decrypt"),new Uint8Array(box.bytes)));}
