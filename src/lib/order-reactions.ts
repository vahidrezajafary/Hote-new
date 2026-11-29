import type { Ticket } from './seed';

export function orderSnapshot(tickets:Ticket[],guestId:string){
 return new Map(tickets.filter(t=>t.guestId===guestId && (t.items.length || t.presets.length || t.note.trim())).map(t=>[t.id,{
  code:t.code,status:t.status,updatedAt:t.updatedAt,
  content:JSON.stringify([t.items.map(i=>[i.itemId,i.qty]),t.presets,t.note,t.pickup,t.delivery]),
 }]));
}
export function changedOrders(previous:ReturnType<typeof orderSnapshot>,current:ReturnType<typeof orderSnapshot>){
 return [...current].filter(([id,ticket])=>{
  const old=previous.get(id);
  return !old || old.status!==ticket.status || old.content!==ticket.content;
 }).map(([id,ticket])=>({
  id,code:ticket.code,at:ticket.updatedAt,status:ticket.status,
  emoji:ticket.status==='cancelled'?'↩️':ticket.status==='done'?'✅':ticket.status==='progress'?'👍':previous.has(id)?'🔔':'👍',
 })).sort((a,b)=>a.at-b.at);
}

export function nextWaitingOrder(tickets:Ticket[],guest:string,threshold:(dept:string)=>number,seen:Set<string>){
 return tickets.filter(t=>t.guestId===guest && (t.status==='new'||t.status==='progress') && t.items.length && !seen.has(t.id))
  .map(t=>({id:t.id,code:t.code,due:t.createdAt+Math.max(0,threshold(t.deptId))*1000}))
  .sort((a,b)=>a.due-b.due)[0];
}
