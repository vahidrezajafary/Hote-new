import { describe,it,expect } from 'vitest';
import { NATIONALITIES,nationalityLanguage,countryName } from './guest-nationality';
import { entries } from './assistant-settings';
describe('guest nationality defaults',()=>{
 it('assigns Urdu to Pakistan and preserves the primary languages of nearby markets',()=>{
  expect(nationalityLanguage('PK')).toBe('ur');expect(nationalityLanguage('IR')).toBe('fa');
  expect(nationalityLanguage('TR')).toBe('tr');expect(nationalityLanguage('DE')).toBe('de');
 });
 it('only produces supported languages for all 249 countries and territories',()=>{
  expect(new Set(NATIONALITIES).size).toBe(249);
  for(const country of NATIONALITIES)expect(entries.some(([code])=>code===nationalityLanguage(country))).toBe(true);
  expect(nationalityLanguage('invalid')).toBe('en');
 });
 it('provides searchable localized names',()=>{
  expect(countryName('PK','fa')).toBe('پاکستان');expect(countryName('PK','en')).toBe('Pakistan');
 });
});
