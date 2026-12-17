const {test}=require('node:test');
const assert=require('node:assert/strict');
const host='feat-auditoria-catalogo-dev.ww-solar.pages.dev';
const env={FOTUS_VERSION:'a'.repeat(64),FOTUS_READ_JWT:'reader',FOTUS_PUBLISHABLE_KEY:'public'};
async function call(token,domain=host,config=env,format='json'){
 const {onRequest}=await import('../functions/api/fotus-dev.js');
 const request=new Request('https://'+domain+'/api/fotus-dev?format='+format,
  {headers:token?{authorization:'Bearer '+token}:{}});
 return onRequest({request,env:config});
}
test('Fotus bloqueia produção, anônimo e formato desconhecido',async()=>{
 assert.equal((await call('token','ww-solar.pages.dev')).status,404);
 assert.equal((await call()).status,401);
 assert.equal((await call('token',host,env,'../')).status,400);
});
for(const [name,role,status] of [
 ['comum',{authorized:true,isSuperAdmin:false},403],
 ['sem indicador',{authorized:true},403],
 ['super admin',{authorized:true,isSuperAdmin:true},200]
])test('Fotus com sessão simulada: '+name,async t=>{
 const mock=t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({app_metadata:{wwsolar_role:'admin'}});
  if(url.includes('technical-share'))return Response.json(role);
  assert.equal(options.headers.Authorization,'Bearer reader');
  assert.ok(url.endsWith('/WW-Fotus-Consolidado.csv'));
  return new Response('fixture');
 });
 const res=await call('token',host,env,'csv');
 assert.equal(res.status,status);
 assert.equal(res.headers.get('cache-control'),'private, no-store');
 assert.equal(mock.mock.callCount(),status===200?3:2);
 if(status===200){
  assert.equal(await res.text(),'fixture');
  assert.equal((await call('token',host,{})).status,503);
 }
});
