import {describe,it,expect,vi,afterEach} from 'vitest';
import {iranMobile,guestUrlSchema,smsInput,smsDeliveryLabel,smsFailureLabel} from './sms';
import {sendSms} from './sms-provider.server';
import {memorablePin,authPassword,normalizeDigits,pinFingerprint} from './guest-pin.server';
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe('Iran guest access boundaries',()=>{
 it('normalizes Iranian and Arabic digits and international mobiles',()=>{
  for(const p of ['۰۹۱۲۳۴۵۶۷۸۹','٠٩١٢٣٤٥٦٧٨٩','+98 (912) 345-6789','00989123456789','989123456789'])expect(iranMobile(p)).toBe('09123456789');
  for(const p of ['+905555555555','0912345','091234567890','abc'])expect(()=>iranMobile(p)).toThrow();
 });
 it('rejects unusable or credential-bearing links without blocking LAN domains',()=>{
  for(const u of ['http://localhost:8080','http://127.0.0.1','javascript:alert(1)','https://user:pass@hotel.test','https://hotel.test/login?token=secret'])expect(guestUrlSchema.safeParse(u).success).toBe(false);
  expect(guestUrlSchema.parse('https://hotel.test/')).toBe('https://hotel.test');expect(guestUrlSchema.safeParse('http://192.168.1.20:8080').success).toBe(true);
 });
 it('accepts only the restricted reception payload',()=>{
  const p={action:'create',requestId:crypto.randomUUID(),roomId:crypto.randomUUID(),name:'Guest',phone:'09123456789',nights:3,people:2};
  expect(smsInput.parse({...p,role:'admin'})).not.toHaveProperty('role');
  for(const nights of [0,367,1.5])expect(smsInput.safeParse({...p,nights}).success).toBe(false);
 });
 it('generates four memorable digits but unique derived Auth passwords per stay',()=>{
  vi.stubEnv('AI_SETTINGS_ENCRYPTION_KEY','test-only-not-a-production-key');
  for(let i=0;i<100;i++){const p=memorablePin();expect(p).toMatch(/^[1-9]\d{3}$/);expect(new Set(p).size).toBe(2);}
  expect(normalizeDigits('۵۸۵۸')).toBe('5858');
  expect(authPassword('stay-1','5858')).not.toBe(authPassword('stay-2','5858'));
  expect(authPassword('stay-1','5858')).toHaveLength(64);
  expect(pinFingerprint('5858')).not.toBe(authPassword('stay-1','5858'));
 });
});
describe('SMS outbound certainty',()=>{
 it('distinguishes carrier processing, handset delivery, and account credit failure',()=>{expect(smsDeliveryLabel(1)).toBe('تحویل گوشی شد');expect(smsDeliveryLabel(3)).toContain('پردازش');expect(smsDeliveryLabel(99)).toContain('مشخص نیست');expect(smsFailureLabel(102)).toContain('اعتبار');});
 it('records provider acceptance without claiming handset delivery',async()=>{
  const f=vi.fn().mockResolvedValue({ok:true,json:async()=>({status:1,data:{messageIds:[123]}})});vi.stubGlobal('fetch',f);
  expect(await sendSms('test-key','3000','09123456789','private')).toEqual({state:'submitted',provider_id:123,provider_code:1});expect(f).toHaveBeenCalledTimes(1);
 });
 it('does not retry a timed out request or leak its content into results',async()=>{
  const f=vi.fn().mockRejectedValue(Error('timeout includes private request'));vi.stubGlobal('fetch',f);
  expect(await sendSms('test-key','3000','09123456789','private')).toEqual({state:'unknown',provider_code:null});expect(f).toHaveBeenCalledTimes(1);
 });
 it('treats malformed success as unknown and a definite rejection as failed',async()=>{
  const f=vi.fn().mockResolvedValueOnce({ok:true,json:async()=>({status:1,data:{messageIds:[]}})}).mockResolvedValueOnce({ok:false,json:async()=>({status:101,message:'private'})});vi.stubGlobal('fetch',f);
  expect((await sendSms('k','3000','09123456789','x')).state).toBe('unknown');
  expect(await sendSms('k','3000','09123456789','x')).toEqual({state:'failed',provider_code:101});
 });
});
