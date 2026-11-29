import { describe, expect, it } from 'vitest';
import { shareSnapshot } from './shared-snapshot';
import { snapshotVersion } from './snapshot-version.server';
import { FOOD_CATALOG, findTemplateItem, templateFinder, templateToItem } from './food-library';

describe('incremental snapshots', () => {
  it('retains the whole snapshot when nothing changed', () => {
    const old={menu:[{id:'a',price:100}],tickets:[],hotel:{name:'Hotel'}};
    expect(shareSnapshot(old,JSON.parse(JSON.stringify(old)))).toBe(old);
  });
  it('changes only the edited item and retains unrelated references', () => {
    const old={menu:[{id:'a',price:100},{id:'b',price:200}],tickets:[],hotel:{name:'Hotel'}};
    const next=shareSnapshot(old,{...old,menu:[{id:'a',price:300},{id:'b',price:200}]});
    expect(next.menu[0]?.price).toBe(300);
    expect(next.menu[1]).toBe(old.menu[1]);
    expect(next.hotel).toBe(old.hotel);
    expect(next.tickets).toBe(old.tickets);
    expect(shareSnapshot(old,{...old,menu:[]} ).menu).toEqual([]);
  });
  it('invalidates for permission, price, media path and lease-window changes', () => {
    const c={menu:[{price:100,imagePath:'a'}]}, viewer={id:'admin',role:'admin'};
    const v=snapshotVersion(c,viewer,1000);
    expect(snapshotVersion(c,viewer,2000)).toBe(v);
    expect(snapshotVersion(c,null,1000)).not.toBe(v);
    expect(snapshotVersion(c,{...viewer,role:'guest'},1000)).not.toBe(v);
    expect(snapshotVersion({menu:[{price:200,imagePath:'a'}]},viewer,1000)).not.toBe(v);
    expect(snapshotVersion({menu:[{price:100,imagePath:'b'}]},viewer,1000)).not.toBe(v);
    expect(snapshotVersion(c,viewer,1_800_000)).not.toBe(v);
  });
  it('keeps library matching equivalent after indexing, including renamed items', () => {
    const items=FOOD_CATALOG.slice(0,40).map((f,i)=>templateToItem(f,'d-rest',String(i)));
    items[0]!.name.fa='نام اختصاصی مدیر';
    items[1]!.libraryId=undefined;
    const find=templateFinder(items);
    for(const f of FOOD_CATALOG)expect(find(f)).toBe(findTemplateItem(items,f));
  });
});
