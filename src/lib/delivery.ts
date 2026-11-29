import type { Ticket } from "./seed";
export function deliveryName(code:string,lang:string){
 const names:Record<string,[string,string,string]>={restaurant:["میز رستوران","Restoran masası","Restaurant table"],room:["اتاق خودم","Kendi odam","My room"],lobby:["لابی","Lobi","Lobby"],pool:["کنار استخر","Havuz kenarı","Poolside"],other:["اتاق دیگر","Başka oda","Another room"]};
 const labels=names[code];
 return labels?.[lang==="fa"?0:lang==="tr"?1:2]??code;
}
export function deliveryLabel(lang:string){return lang==="fa"?"محل تحویل":lang==="tr"?"Teslimat yeri":"Delivery location";}
export function deliveryText(ticket:Ticket,lang:string){
 const d=ticket.delivery;
 if(!d)return "";
 const room=d.location==="other"?d.room:d.location==="room"?ticket.serviceLocation:undefined;
 return [deliveryName(d.location,lang),room].filter(Boolean).join(" · ");
}
