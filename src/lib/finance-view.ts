import type { FinanceData, Shift } from "./finance";
import type { Ticket } from "./seed";
export function financeView(data:FinanceData, dept:string,date:string){
 const shifts=new Map(data.shifts.map(s=>[s.id,s]));
 const byTicket=new Map<string,{cash:number;card:number}>(),byShift=new Map<string,{cash:number;card:number}>();
 for(const p of data.payments){const sign=p.kind==="refund"?-1:1;for(const [map,key] of [[byTicket,p.ticket_id],[byShift,p.shift_id]] as const){const t=map.get(key)??{cash:0,card:0};t.cash+=sign*p.cash;t.card+=sign*p.card;map.set(key,t);}}
 const payments=data.payments.filter(p=>(dept==="all"||p.dept_id===dept)&&(!date||shifts.get(p.shift_id)?.work_date===date));
 const orders=(data.orders??[]).filter(t=>(dept==="all"||t.deptId===dept)&&t.status==="done");
 const balance=(t:Ticket)=>t.items.reduce((n,i)=>n+i.qty*(i.unitPrice??0),0)-(byTicket.get(t.id)?.cash??0)-(byTicket.get(t.id)?.card??0);
 const expected=(s:Shift)=>({cash:s.opening_cash+(byShift.get(s.id)?.cash??0),card:(s.opening_card??0)+(byShift.get(s.id)?.card??0)});
 const paidIds=new Set(payments.filter(p=>p.kind==="payment"&&((byTicket.get(p.ticket_id)?.cash??0)+(byTicket.get(p.ticket_id)?.card??0)>0)).map(p=>p.ticket_id));
 const items=new Map<string,Ticket["items"][number]>();
 for(const order of orders)if(paidIds.has(order.id))for(const i of order.items){const previous=items.get(i.itemId);items.set(i.itemId,{...i,qty:(previous?.qty??0)+i.qty});}
 return {payments,orders,balance,expected,items:[...items.values()]};
}
export function paymentAttempt(previous:{signature:string;id:string}|null,payload:unknown){const signature=JSON.stringify(payload);return previous?.signature===signature?previous:{signature,id:crypto.randomUUID()};}
