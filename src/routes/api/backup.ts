import { createFileRoute } from '@tanstack/react-router';
async function handle(request: Request) {
 const headers = { 'Cache-Control': 'no-store' };
 try {
  const { installer } = await import('@/lib/installation.functions');
  await installer(request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '');
 } catch { return Response.json({ error: 'forbidden' }, { status: 403, headers }); }
 const url = new URL(request.url), action = url.searchParams.get('action') ?? '', id = url.searchParams.get('id') ?? '';
 if (!['status','create','download','upload','validate','restore'].includes(action) || (id && !/^[a-zA-Z0-9-]{1,80}$/.test(id)))
  return Response.json({ error:'invalid' }, {status:400,headers});
 const size = Number(request.headers.get('content-length') ?? request.headers.get('x-file-size') ?? 0);
 if (action === 'upload' && (!Number.isSafeInteger(size) || size <= 0 || size > 2*1024**3)) return Response.json({error:'upload_limit'}, {status:413,headers});
 const { request: http } = await import('node:http');
 const { Readable } = await import('node:stream');
 return new Promise<Response>((resolve) => {
  const upstream = http({socketPath:process.env['ELY_BACKUP_SOCKET'] ?? '/run/ely-backup/service.sock',path:`/${action}?id=${encodeURIComponent(id)}`,method:'POST',headers:{Authorization:`Bearer ${process.env['HOTEL_CONTROL_KEY'] ?? ''}`,'Content-Length': action==='upload'?size:0,'X-Confirm':request.headers.get('x-confirm') ?? ''}}, res => {
   const h: Record<string,string> = {...headers,'Content-Type':String(res.headers['content-type'] ?? 'application/json')};
   if(res.headers['content-length'])h['Content-Length']=String(res.headers['content-length']);
   if(action==='download' && res.statusCode===200)h['Content-Disposition']=`attachment; filename="ELY-${id}.zip"`;
   resolve(new Response(Readable.toWeb(res) as ReadableStream,{status:res.statusCode ?? 502,headers:h}));
  });
  upstream.setTimeout(300000,()=>upstream.destroy(new Error('timeout')));
  upstream.on('error',()=>resolve(Response.json({error:'backup_service_unavailable'},{status:503,headers})));
  request.signal.addEventListener('abort',()=>upstream.destroy(),{once:true});
  if(action==='upload' && request.body) Readable.fromWeb(request.body as any).on('error',()=>upstream.destroy()).pipe(upstream);
  else upstream.end();
 });
}
export const Route = createFileRoute('/api/backup')({server:{handlers:{POST:({request})=>handle(request)}}});
