import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { FOOD_CATALOG, foodImage, templateToItem } from './food-library';
import images from './food-images-tr.json';
import prices from './sample-prices-tr.json';
describe('Turkish image catalog',()=>{it('maps every Turkish-market item to a real photo and lira sample price',()=>{const foods=FOOD_CATALOG.filter(f=>f.markets.includes('tr')||f.cuisines.includes('tr'));expect(foods).toHaveLength(296);for(const f of foods){const url=foodImage(f,'TR');expect(url,f.id).toBeTruthy();expect(existsSync(resolve('public','.'+decodeURIComponent(url!))),f.id).toBe(true);expect((prices.catalog as Record<string,number>)[f.id],f.id).toBeGreaterThan(0)}expect(Object.keys(images)).toHaveLength(296)})});
