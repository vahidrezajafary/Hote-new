import { describe,it,expect } from "vitest";
import {accountSchema,accountEmail,passwordSchema} from "./account-rules";
describe("production account rules",()=>{
 it("uses normalized usernames",()=>{expect(accountEmail("Manager.One")).toBe("manager.one@accounts.hotel.internal");});
 it("requires a guest room",()=>{expect(accountSchema.safeParse({username:"guest.one",name:"Guest",role:"guest",lang:"fa",active:true,password:"LongSecure9!"}).success).toBe(false);});
 it("requires a manager department",()=>{expect(accountSchema.safeParse({username:"manager.one",name:"Manager",role:"department_manager",lang:"fa",active:true,password:"LongSecure9!"}).success).toBe(false);});
 it("rejects weak passwords",()=>{expect(passwordSchema.safeParse("short").success).toBe(false);expect(passwordSchema.safeParse("LongSecure9!").success).toBe(true);});
});