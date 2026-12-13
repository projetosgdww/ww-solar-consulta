// Read-only reference gateway. Never route production to DEV.
const devHost=h=>h==='feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev'||/^[a-f0-9]{8}\.ww-solar-economia-dev\.pages\.dev$/.test(h);
const devUpstream='https://ww-tarifas-api-dev.wwplataform.workers.dev/v1/referencia-b1';
function reply(body,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});}
export async function onRequest({request,env={}}){
 const u=new URL(request.url),dev=devHost(u.hostname),prod=u.hostname==='catalogo.wwplatform.com.br';
 if(!dev&&!prod)return reply({ok:false,code:'UNKNOWN_ENVIRONMENT'},404);
 if(request.method!=='GET')return reply({ok:false,code:'METHOD_NOT_ALLOWED'},405);
 const values=u.searchParams.getAll('competencia'),m=values[0];
 if([...u.searchParams.keys()].length!==1||values.length!==1||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(m??''))return reply({ok:false,code:'INVALID_MONTH'},400);
 try{
 const upstream=new URL(dev?devUpstream:env.AUDITORIA_TARIFAS_PROD_URL);
 if(upstream.protocol!=='https:'||upstream.username||upstream.password||upstream.search||upstream.hash||(!dev&&(/dev|preview|staging/i.test(upstream.hostname)||upstream.hostname===u.hostname)))throw Error('Invalid upstream');
 upstream.searchParams.set('competencia',m);
 const r=await fetch(upstream,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
 const d=await r.json();
 if(!r.ok||!d.ok||d.environment!==(dev?'DEV':'PROD')||d.billingReady!==false||d.month!==m||!Array.isArray(d.periods))throw Error('Invalid reference');
 return reply(d);
 }catch{return reply({ok:false,code:'REFERENCE_UNAVAILABLE'},503);}
}
