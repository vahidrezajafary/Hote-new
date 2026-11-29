import { beforeEach, expect, it, vi } from "vitest";
const m=vi.hoisted(()=>({active:false,installer:false,user:null as unknown,fail:false}));
vi.mock("@tanstack/react-start",()=>({createMiddleware:()=>({server:(fn:unknown)=>fn})}));
vi.mock("@tanstack/react-start/server",()=>({getRequestHeader:()=>undefined}));
vi.mock("./launch.server",()=>({launchState:async()=>{if(m.fail)throw Error("setup_unavailable");return {activated_at:m.active?"date":null}},isInstaller:async()=>m.installer}));
vi.mock("./accounts.server",()=>({accountForToken:async()=>m.user}));
import { launchMiddleware } from "./launch-middleware";
const call=(name:string)=>{const next=vi.fn(async()=>"allowed");return {next,result:(launchMiddleware as unknown as Function)({next,data:{token:"signed"},serverFnMeta:{name}})}};
beforeEach(()=>{m.active=false;m.installer=false;m.user=null;m.fail=false});
it.each(["apiCreateOrder","apiSms","apiFinanceAction","apiAccommodationAction","apiSaveConfig","futureEndpoint"])("blocks %s before setup, including new endpoints by default",async(name)=>{
 const c=call(name);await expect(c.result).rejects.toThrow("installation_required");expect(c.next).not.toHaveBeenCalled();
});
it("does not confuse an ordinary admin with an installer",async()=>{m.user={role:"admin"};await expect(call("apiSetupSave").result).rejects.toThrow("installation_required")});
it("permits authenticated installer tooling and preview",async()=>{m.installer=true;await expect(call("apiSetupSave").result).resolves.toBe("allowed")});
it("fails closed if installation state is unavailable",async()=>{m.fail=true;m.installer=true;await expect(call("apiSaveConfig").result).rejects.toThrow("setup_unavailable")});
it("continues into existing authorization after activation",async()=>{m.active=true;await expect(call("apiCreateOrder").result).resolves.toBe("allowed")});
it.each(["apiLoad","apiLogin","apiHotelIdentity"])("permits the redacted/auth bootstrap %s",async(name)=>{await expect(call(name).result).resolves.toBe("allowed")});
