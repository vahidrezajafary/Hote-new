import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {SupportDock} from "./SupportDock";
vi.mock("./AssistantMascot",()=>({AssistantMascot:()=>null}));
vi.mock("./VoiceAssistant",()=>({VoiceAssistantPanel:()=> <span>voice</span>}));
vi.mock("./panel",()=>({ChatThread:({tk}:{tk:{id:string}})=><p>ticket {tk.id}</p>}));
vi.mock("@/lib/assistant-bell",()=>({ringHotelBell:vi.fn()}));
vi.mock("@/lib/auth",()=>({useAuth:()=>({user:{id:"guest",role:"guest"}})}));
vi.mock("@/lib/i18n",()=>({isRtl:()=>false,useLang:()=>({lang:"en",t:(k:string)=>k,tl:(x:{en:string})=>x?.en})}));
const fixture=vi.hoisted(()=>({business:undefined,depts:[{id:"r",name:{en:"Restaurant"}},{id:"c",name:{en:"Cafe"}}],tickets:[
  {id:"r1",deptId:"r",guestId:"guest",status:"progress",messages:[{id:"m1",at:1,from:"staff"}]},
  {id:"c1",deptId:"c",guestId:"guest",status:"done",messages:[{id:"m2",at:2,from:"staff"}]},
]}));
vi.mock("@/lib/store",()=>({useStore:()=>({db:fixture})}));
beforeEach(()=>localStorage.clear());
afterEach(cleanup);
it("opens the newest unread conversation, including a completed order, and keeps the other department unread",async()=>{
 render(<SupportDock/>);
 fireEvent.click(screen.getByRole("button",{name:"sup_bot"}));
 expect(await screen.findByText("ticket c1")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:/Cafe/}));
 const restaurant=screen.getByRole("button",{name:/Restaurant/});
 expect(restaurant.querySelector('[aria-label="new_message"]')).toBeTruthy();
 expect(screen.getByRole("button",{name:"Cafe"}).querySelector('[aria-label="new_message"]')).toBeNull();
 fireEvent.click(restaurant);
 expect(await screen.findByText("ticket r1")).toBeTruthy();
 await waitFor(()=>expect(JSON.parse(localStorage.getItem("ely_read_chats_guest")!)).toEqual({c1:"m2",r1:"m1"}));
});
