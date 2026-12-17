// Somente o alias estável da branch. Nenhum caminho de objeto vem do cliente.
const host='feat-auditoria-catalogo-dev.ww-solar.pages.dev';
const session='https://ww-solar-propostas-preview.pages.dev/api/technical-share';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers});
export async function onRequest({request,env}){
  const url=new URL(request.url);
  if(url.hostname!==host||url.protocol!=='https:')return deny(404);
  if(!['GET','HEAD'].includes(request.method))return deny(405);
  const format=url.searchParams.get('format')||'json';
  if(!['csv','json'].includes(format))return deny(400);
  const authorization=request.headers.get('authorization');
  if(!/^Bearer [^\s]+$/i.test(authorization||''))return deny(401);
  try{
    if(!env.FOTUS_PUBLISHABLE_KEY)return deny(503);
    const profile=await fetch('https://drutoqwkjzdsirqthdux.supabase.co/auth/v1/user',{
      headers:{authorization,apikey:env.FOTUS_PUBLISHABLE_KEY},redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!profile.ok)return deny(401);
    const metadata=(await profile.json()).app_metadata;
    if(metadata?.wwsolar_role!=='admin'||String(metadata.wwsolar_password_change_required)==='true')return deny(403);
    const auth=await fetch(session,{method:'POST',redirect:'error',
      headers:{authorization,'Content-Type':'application/json'},
      body:JSON.stringify({action:'session'}),signal:AbortSignal.timeout(10000)});
    if(!auth.ok)return deny(auth.status===401?401:403);
    const role=await auth.json();
    if(role.authorized!==true||role.isSuperAdmin!==true)return deny(403);
    // Segredo exclusivo de preview, limitado à leitura de objetos Fotus.
    if(request.method==='HEAD')return deny(204);
    const key=env.FOTUS_READ_JWT,version=env.FOTUS_VERSION;
    if(!key||!/^[a-f0-9]{64}$/.test(version||''))return deny(503);
    const name='WW-Fotus-Consolidado.'+format;
    const res=await fetch('https://drutoqwkjzdsirqthdux.supabase.co/storage/v1/object/authenticated/fotus-base-privada-dev/'+version+'/'+name,
      {redirect:'error',headers:{apikey:env.FOTUS_PUBLISHABLE_KEY,Authorization:'Bearer '+key}});
    if(!res.ok)return deny(503);
    return new Response(res.body,{headers:{...headers,'Content-Type':format==='csv'?'text/csv':'application/json',
      'Content-Disposition':'attachment; filename="'+name+'"'}});
  }catch{return deny(503);}
}
