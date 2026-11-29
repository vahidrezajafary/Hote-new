import {expect,it} from 'vitest';
import {spokenMatches} from './spoken-menu';
const menu=[{name:{fa:'خورش قورمه سبزی'}},{name:{fa:'پیتزا پپرونی'}},{name:{fa:'چای'}}];
it.each(['قُرمه سبزی','قوره سبزی','قورمهسبزی'])('matches spoken stew %s',q=>expect(spokenMatches(menu,q).matches[0]).toBe(menu[0]));
it('offers similar items for clarification',()=>{const found=spokenMatches(menu,'پپرانی');expect(found.approximate).toBe(true);expect(found.matches).toEqual([menu[1]]);});
it('keeps unrelated names out',()=>expect(spokenMatches(menu,'اسپاگتی').matches).toEqual([]));
