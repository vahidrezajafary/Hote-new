import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({config:{} as any,viewer:null as any,active:true,installer:false,signs:vi.fn(),tickets:[] as any[]}));
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>({inputValidator:(validate:Function)=>({handler:(fn:Function)=>({data}:any)=>fn({data:validate(data)})})})}));
vi.mock('./accounts.server',()=>({accountForToken:async()=>m.viewer,visibleAccounts:async(v:any)=>v?[v]:[]}));
vi.mock('./launch.server',()=>({launchAccess:async()=>({active:m.active,installer:m.installer})}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{
 from:(table:string)=>{let id='';const q:any={select:()=>q,eq:(_k:string,v:string)=>{id=v;return q},order:()=>q,in:()=>q,
 maybeSingle:async()=>({data:{data:id==='main'?m.config:undefined},error:null}),
 limit:async()=>({data:table==='tickets'?m.tickets.map(data=>({data})):[],error:null})};return q},
 storage:{from:()=>({createSignedUrls:m.signs})}
}}));
import { apiLoad } from './api.functions';
import { makeSeed } from './seed';
const load=apiLoad as unknown as (args:{data:{token?:string;configVersion?:string}})=>Promise<any>;
beforeEach(()=>{m.config=makeSeed();m.config.menu=m.config.menu.slice(0,3).map((i:any)=>({...i,imagePath:'menu/shared.webp'}));m.viewer=null;m.active=true;m.installer=false;m.tickets=[];m.signs.mockReset().mockImplementation(async(paths:string[])=>({data:paths.map(path=>({path,signedUrl:'/signed/'+path})),error:null}));});
it('transmits a complete initial snapshot then skips config and signing on unchanged polls',async()=>{
 const first=await load({data:{}});expect(first.config.menu).toHaveLength(3);expect(m.signs).toHaveBeenCalledTimes(1);expect(m.signs.mock.calls[0]![0]).toEqual(['menu/shared.webp']);
 const next=await load({data:{configVersion:first.configVersion}});expect(next.configUnchanged).toBe(true);expect(next.config).toBeNull();expect(m.signs).toHaveBeenCalledTimes(1);
 m.config.menu[0].price+=1;const changed=await load({data:{configVersion:first.configVersion}});expect(changed.config.menu[0].price).toBe(m.config.menu[0].price);
});
it('never accepts an admin revision after logout or a setup lock',async()=>{
 m.viewer={id:'admin',role:'admin',active:true};const signed=await load({data:{token:'signed'}});
 m.viewer=null;const guest=await load({data:{configVersion:signed.configVersion}});expect(guest.configUnchanged).toBe(false);expect(guest.config.users).toEqual([]);
 m.active=false;const locked=await load({data:{configVersion:guest.configVersion}});expect(locked.config).toBeNull();expect(locked.configUnchanged).not.toBe(true);
});
it('continues returning new authorized tickets without retransmitting the menu',async()=>{
 m.viewer={id:'admin',role:'admin',active:true};const first=await load({data:{token:'signed'}});
 m.tickets=[{id:'new',code:1001,status:'new',messages:[]}];
 const next=await load({data:{token:'signed',configVersion:first.configVersion}});expect(next.configUnchanged).toBe(true);expect(next.tickets[0].id).toBe('new');
});
