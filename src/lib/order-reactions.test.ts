import { it,expect } from 'vitest';
import {orderSnapshot,changedOrders,nextWaitingOrder} from './order-reactions';
import type {Ticket} from './seed';
const ticket:Ticket={id:'one',guestId:'g',code:101,deptId:'r',items:[{itemId:'dish',qty:1}],note:'',presets:[],messages:[],status:'new',createdAt:1,updatedAt:1};
const snap=(patch:Partial<Ticket>={})=>orderSnapshot([{...ticket,...patch}],'g');
it('reacts once to actual order transitions',()=>{
 expect(changedOrders(new Map(),snap())[0]?.emoji).toBe('👍');
 expect(changedOrders(snap(),snap({note:'extra sauce'}))[0]?.emoji).toBe('🔔');
 expect(changedOrders(snap(),snap({status:'cancelled'}))[0]?.emoji).toBe('↩️');
 expect(changedOrders(snap(),snap({status:'done'}))[0]?.emoji).toBe('✅');
 expect(changedOrders(snap(),snap({updatedAt:2}))).toEqual([]);
 expect(snap({guestId:'another'}).size).toBe(0);
});

it('uses the department clock and skips finished or previously shown orders',()=>{
 const next=(t:Ticket,shown=new Set<string>())=>nextWaitingOrder([t],'g',()=>120,shown);
 expect(next(ticket)?.due).toBe(120001);
 expect(next(ticket,new Set(['one']))).toBeUndefined();
 expect(next({...ticket,status:'cancelled'})).toBeUndefined();
 expect(next({...ticket,items:[]})).toBeUndefined();
});
