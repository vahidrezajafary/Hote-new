import {describe,it,expect,vi} from 'vitest';
const auth=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/installation.functions',()=>({installer:auth}));
vi.mock('@tanstack/react-router',()=>({createFileRoute:()=> (definition:any)=>definition}));
import {Route} from '../routes/api/backup';
const post=(request:Request)=>(Route as any).server.handlers.POST({request});
describe('backup authorization boundary',()=>{
 it('denies a request before contacting the worker',async()=>{auth.mockRejectedValueOnce(Error('Forbidden'));const r=await post(new Request('http://localhost/api/backup?action=download&id=anything',{method:'POST'}));expect(r.status).toBe(403)});
 it('requires installer ACL even for status',async()=>{auth.mockRejectedValueOnce(Error('Forbidden'));const r=await post(new Request('http://localhost/api/backup?action=status',{method:'POST',headers:{Authorization:'Bearer staff-fixture'}}));expect(r.status).toBe(403);expect(auth).toHaveBeenLastCalledWith('staff-fixture')});
 it('rejects unsafe paths',async()=>{auth.mockResolvedValueOnce({});const r=await post(new Request('http://localhost/api/backup?action=download&id=../runtime.env',{method:'POST'}));expect(r.status).toBe(400)});
 it('rejects oversized uploads',async()=>{auth.mockResolvedValueOnce({});const r=await post(new Request('http://localhost/api/backup?action=upload',{method:'POST',headers:{'X-File-Size':'99999999999'}}));expect(r.status).toBe(413)});
});

