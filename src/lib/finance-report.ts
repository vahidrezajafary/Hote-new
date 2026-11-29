import type { FinanceData, Shift } from "./finance";
import type { Ticket } from "./seed";
import { hotelWorkDate, type Market } from "./market";
export type SaleRow={key:string;deptId:string;name:Ticket["items"][number]["name"];qty:number;amount:number;unknown:boolean;orders:number;request:boolean};
/** Fulfilment, not collection: include free and unpaid services; never allocate cash refunds to arbitrary items. */
export function salesReport(data:FinanceData,dept:string,date:string,market?:Market){
 const rows=new Map<string,SaleRow>();
 for(const order of data.orders??[]){
  if(order.status!=="done"||(dept!=="all"&&order.deptId!==dept)||(date&&hotelWorkDate(new Date(order.createdAt),market)!==date))continue;
  const counted=new Set<string>();
  const items=order.items.length?order.items:[{itemId:"__request",qty:1,unitPrice:0}];
  for(const item of items){
   const request=!order.items.length,key=JSON.stringify([order.deptId,item.itemId]);
   const row=rows.get(key)??{key,deptId:order.deptId,name:item.name,qty:0,amount:0,orders:0,unknown:false,request};
   row.qty+=item.qty;row.orders+=counted.has(key)?0:1;counted.add(key);
   if(item.unitPrice===undefined)row.unknown=true;else row.amount+=item.qty*item.unitPrice;
   rows.set(key,row);
  }
 }
 return [...rows.values()];
}
export function handoverCandidates(shifts:Shift[],dept:string){
 const used=new Set(shifts.map(s=>s.received_from).filter(Boolean));
 return shifts.filter(s=>s.dept_id===dept&&["pending","approved"].includes(s.status)&&s.counted_cash!==null&&!used.has(s.id));
}
