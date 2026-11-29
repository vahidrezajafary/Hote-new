import {describe,it,expect} from 'vitest';
import {businessOf,businessPreset,businessDeptActive,businessSchema,moduleEnabled,locationLabel} from './business';
import {addDays,isoDay,stayNights} from './accommodation';
describe('business installations',()=>{
 it('preserves legacy hotel services without an installation row',()=>{
  for(const m of ['housekeeping','accommodation','restaurant','printing'] as const)expect(moduleEnabled(undefined,m)).toBe(true);
 });
 it('keeps department switches independent from installed modules',()=>{
  const d={id:'c',kind:'cafe' as const,name:{fa:'کافه',en:'Cafe',ar:'مقهى'},active:true};
  expect(businessDeptActive(d,businessPreset('restaurant'))).toBe(false);
  expect(businessDeptActive(d,businessPreset('cafe'))).toBe(true);
  expect(businessDeptActive({...d,active:false},businessPreset('cafe'))).toBe(false);
 });
 it('rejects unknown and duplicate modules and a feature-only installation',()=>{
  for(const modules of [['invalid'],['cafe','cafe'],['printing','assistant']])expect(businessSchema.safeParse({kind:'cafe',location:'table',modules}).success).toBe(false);
  expect(()=>businessOf({kind:'invalid'})).toThrow();
 });
 it('uses the saved service-location type on receipts',()=>{
  expect(locationLabel(businessPreset('restaurant'),'fa')).toBe('میز');
  expect(locationLabel(businessPreset('cafe'),'tr')).toBe('Masa');
  expect(locationLabel(undefined,'fa')).toBe('اتاق');
 });
});
describe('stay dates',()=>{
 it('rejects impossible dates rather than silently rolling into another month',()=>{
  expect(isoDay.safeParse('2026-02-29').success).toBe(false);
  expect(isoDay.safeParse('2028-02-29').success).toBe(true);
 });
 it('uses nights consistently across month and daylight-saving boundaries',()=>{
  expect(addDays('2026-12-31',1)).toBe('2027-01-01');
  expect(stayNights('2026-03-28','2026-03-30')).toBe(2);
 });
});
