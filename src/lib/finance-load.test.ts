import {beforeEach,describe,expect,it,vi} from "vitest";
const state=vi.hoisted(()=>({role:"admin",error:false,calls:[] as unknown[]}));
vi.mock("@tanstack/react-start",()=>({createServerFn:()=>({inputValidator:()=>({handler:(h:unknown)=>h})})}));
vi.mock("./accounts.server",()=>({accountForToken:async()=>({id:"actor",role:state.role,deptId:"d1"})}));
vi.mock("@/integrations/supabase/client.server",()=>({supabaseAdmin:{rpc:async(name:string,args:unknown)=>{state.calls.push({name,args});return {error:state.error?{}:null,data:{shifts:[],payments:Array.from({length:6001},(_,i)=>({id:String(i)})),orders:Array.from({length:1201},(_,i)=>({id:String(i)})),reports:[],asOf:"2026-11-22"}};}}}));
import {apiFinanceLoad} from "./finance.functions";
const load=apiFinanceLoad as unknown as (v:{data:{token:string}})=>Promise<{payments:unknown[];orders:unknown[]}>;
beforeEach(()=>{state.role="admin";state.error=false;state.calls=[];});
describe("consistent financial snapshot",()=>{
 it("does not truncate old orders or payments",async()=>{const r=await load({data:{token:"t"}});expect(r.payments).toHaveLength(6001);expect(r.orders).toHaveLength(1201);expect(state.calls).toEqual([{name:"hotel_finance_snapshot",args:{p_actor:"actor"}}]);});
 it("passes the authenticated actor for database department scoping",async()=>{state.role="department_manager";await load({data:{token:"t"}});expect(state.calls).toHaveLength(1);});
 it("fails visibly instead of returning partial totals",async()=>{state.error=true;await expect(load({data:{token:"t"}})).rejects.toThrow("finance_unavailable");});
 it("denies guests before accessing data",async()=>{state.role="guest";await expect(load({data:{token:"t"}})).rejects.toThrow("Forbidden");expect(state.calls).toHaveLength(0);});
});
