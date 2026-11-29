import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { FOOD_CATALOG, foodImage, templateToItem } from './food-library';
describe('Iranian kebab photography',()=>{
 it('binds every Iranian kebab to its own named, decodable WebP asset and draft',()=>{
  const foods=FOOD_CATALOG.filter(f=>f.groups.includes('کباب‌ها')&&f.cuisines.includes('ir'));
  expect(foods).toHaveLength(17);
  const hashes=new Set<string>();
  for(const f of foods){
   const url=foodImage(f)!;expect(url).toBeTruthy();
   expect(decodeURIComponent(url.split('/').at(-1)!)).toBe(f.name+'.webp');
   const bytes=readFileSync('public'+decodeURIComponent(url));
   expect(bytes.toString('ascii',0,4)).toBe('RIFF');expect(bytes.toString('ascii',8,12)).toBe('WEBP');
   hashes.add(createHash('sha256').update(bytes).digest('hex'));
   const draft=templateToItem(f,'restaurant',f.id);expect(draft.image).toBe(url);expect(draft.imageRemoved).toBe(false);expect(draft.active).toBe(false);
  }
  expect(hashes.size).toBe(17);
 });
});
