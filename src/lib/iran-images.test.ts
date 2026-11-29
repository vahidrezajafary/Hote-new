import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { FOOD_CATALOG, foodImage, templateToItem } from './food-library';
describe('Iran market photography', () => {
 it('provides an individual local image for every food, cafe, fast-food and lounge template', () => {
  const foods=FOOD_CATALOG.filter(f=>f.markets.includes('ir')||f.cuisines.includes('ir'));
  expect(foods.length).toBeGreaterThan(300);
  const hashes=new Set<string>();
  for(const f of foods){
   const url=foodImage(f);expect(url, f.id+' '+f.name).toBeTruthy();
   const bytes=readFileSync('public'+decodeURIComponent(url!));
   expect(bytes.toString('ascii',0,4),f.id).toBe('RIFF');
   expect(bytes.toString('ascii',8,12),f.id).toBe('WEBP');
   expect(bytes.length).toBeLessThan(700000);
   hashes.add(createHash('sha256').update(bytes).digest('hex'));
   const draft=templateToItem(f,'test',f.id);expect(draft.image).toBe(url);expect(draft.imageRemoved).toBe(false);
  }
  expect(hashes.size).toBe(foods.length);
 });
});
