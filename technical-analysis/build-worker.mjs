import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
// Only explicit, audited local modules. No runtime eval or external dependencies.
export async function buildTechnicalWorker(here,{official=false}={}){
 const names=['project-pricing.mjs','fotus-catalog.mjs','kit-completeness.mjs','public-kit-catalog.mjs','core.mjs','share-core.mjs','ceara-municipios.mjs','municipal-irradiance.mjs','quote-core.mjs','technical-inventory.mjs','module-identification.mjs','electrical-profiles.mjs','structure-engineering.mjs','auto-engineering.mjs','fotus-composition-evidence.mjs','kit-readiness.mjs','catalog-import.mjs','share-service.mjs'],parts=['const modules=Object.create(null);'];
 for(const name of names){
  let src=await readFile(join(here,name),'utf8'),exports=[];
  src=src.replace(/^import \{([\w,\s]+)\} from '\.\/([\w.-]+)';$/gm,(_,keys,dep)=>{if(!names.slice(0,names.indexOf(name)).includes(dep))throw Error('Invalid dependency '+dep);return 'const {'+keys+'}=modules['+JSON.stringify(dep)+'];';});
  src=src.replace(/^export \{([\w,\s]+)\};$/gm,(_,keys)=>{exports.push(...keys.split(',').map(x=>x.trim()));return '';});
  src=src.replace(/^export ((?:async )?function|const) (\w+)/gm,(_,kind,key)=>{exports.push(key);return kind+' '+key;});
  if(/^(import|export)\b/m.test(src))throw Error('Unsupported module syntax '+name);
  parts.push('modules['+JSON.stringify(name)+']=(()=>{\n'+src+'\nreturn {'+exports.join(',')+'};\n})();');
 }
 parts.push(`export default {async fetch(request,env){
 const path=new URL(request.url).pathname.replace(/\\/$/,'');
 if(path==='/api/technical-share')return modules['share-service.mjs'].handleShare(request,env,{official:${official===true}});
 if(path==='/api/technical-health'&&request.method==='GET'){
 let ready=false,adminSchema=false;try{ready=!!(await env.TECHNICAL_DB.prepare("SELECT 1 AS ok").first())?.ok;await env.TECHNICAL_DB.prepare('SELECT count(*) AS total FROM technical_admins').first();adminSchema=true;}catch{}
 let catalogProbe;
 if(new URL(request.url).searchParams.get('catalog')==='1'){
  try{const rows=await modules['public-kit-catalog.mjs'].readPublicKitCatalog((...args)=>fetch(...args),env.CATALOG_PUBLISHABLE_KEY);catalogProbe={ok:true,count:rows.length};}
  catch{catalogProbe={ok:false};}
 }
 let upstream={reachable:false};try{const r=await fetch('https://drutoqwkjzdsirqthdux.supabase.co/auth/v1/health',{headers:{apikey:env.CATALOG_PUBLISHABLE_KEY||''},redirect:'manual'});upstream={reachable:true,status:r.status,redirected:r.status>=300&&r.status<400};}catch(e){upstream={reachable:false,exception:e?.name||'unknown',code:String(e?.message||'').toLowerCase().includes('fetch')?'FETCH_FAILURE':'OTHER'};}
 return new Response(JSON.stringify({service:'${official?'ww-solar-propostas':'ww-solar-technical-dev'}',database:ready,adminSchema,authConfigured:!!env.CATALOG_PUBLISHABLE_KEY,revision:'manual-redirect-secure-v4',upstream,catalogProbe}),{status:ready?200:503,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
 }
 if(path.startsWith('/api/'))return new Response(JSON.stringify({error:'Rota indisponível.'}),{status:404,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 return env.ASSETS.fetch(request);
 }};`);
 return parts.join('\n');
}

