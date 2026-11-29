import { createServerFn } from "@tanstack/react-start";
import {z} from "zod";
import {smsInput} from "./sms";
export const apiSms=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token:z.string().min(1).max(10000),input:smsInput}).parse(d)).handler(async({data})=>{
 const {handleSms}=await import("./sms.server");
 return handleSms(data.token,data.input);
});
