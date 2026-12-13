// DEV only. The browser sends only the tariff month, never invoice values.
const upstream='https://ww-tarifas-api-dev.wwplataform.workers.dev/v1/referencia-b1';
const alias='feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev';
const isDev=host=>host===alias||/^[a-f0-9]{8}\.ww-solar-economia-dev\.pages\.dev$/.test(host);
function reply(body,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});}
export async function onRequest({request}){
 const u=new URL(request.url);
 if(!isDev(u.hostname))return reply({ok:false,code:'DEV_ONLY'},404);
 if(request.method!=='GET')return reply({ok:false,code:'METHOD_NOT_ALLOWED'},405);
 const values=u.searchParams.getAll('competencia'),m=values[0];
 if([...u.searchParams.keys()].length!==1||values.length!==1||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(m??''))return reply({ok:false,code:'INVALID_MONTH'},400);
 try{const r=await fetch(upstream+'?competencia='+encodeURIComponent(m),{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
 const d=await r.json();
 if(!r.ok||!d.ok||d.environment!=='DEV'||d.billingReady!==false||d.month!==m||!Array.isArray(d.periods))return reply({ok:false,code:'REFERENCE_UNAVAILABLE'},503);
 return reply(d);
 }catch{return reply({ok:false,code:'REFERENCE_UNAVAILABLE'},503);}
}
