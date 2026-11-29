import {describe,expect,it} from "vitest";
import {roomOccupancyTone,type Room,type Stay} from "./accommodation";
const today="2026-11-30";
const room:Room={id:"1",number:"101",floor:"1",room_type:"",capacity:2,condition:"ready",active:true,note:"",version:1,occupied:false};
const makeStay=(status:Stay["status"],departure:string):Stay=>({id:"s",code:1,room_id:"1",guest_name:"",phone:"",arrival:today,party_size:1,departure,status,checked_in_at:null,checked_out_at:null,note:"",version:1,created_at:today});
describe("room card colours",()=>{
 it("distinguishes an unoccupied room, a reservation, and a completed stay",()=>{
  expect(roomOccupancyTone(room,[],today)).toBe("green");
  expect(roomOccupancyTone(room,[makeStay("reserved","2026-12-02")],today)).toBe("gray");
  expect(roomOccupancyTone(room,[makeStay("checked_out",today)],today)).toBe("green");
 });
 it.each([["2026-12-01","blue"],["2026-12-02","purple"],["2026-12-03","red"],[today,"red"]])("checks departure %s by hotel date",(date,colour)=>{
  expect(roomOccupancyTone({...room,condition:"dirty"},[makeStay("reserved","2026-12-05"),makeStay("checked_in",date)],today)).toBe(colour);
 });
});
