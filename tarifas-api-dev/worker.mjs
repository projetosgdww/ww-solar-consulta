import {auditResponse} from './audit.mjs';
import {panelResponse} from './panel.mjs';
// DEV only: public regulatory data, no billing or writes.
const CNPJ = '07047251000170';
const META = { api: 'ww-tarifas', version: '1.2.0-dev', environment: 'DEV', billingReady: false };
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
function json(status, body) { return new Response(JSON.stringify({...META,...body}), {status,headers}); }
class InputError extends Error {}
function fail(msg) { throw new InputError(msg); }
function param(p,k,required=false) {
 const a=p.getAll(k); if(a.length>1)fail('Parametro duplicado: '+k);
 const v=a[0]; if(v===undefined){if(required)fail('Parametro obrigatorio: '+k);return null;}
 if(!v.trim()||v.length>120||v!==v.trim())fail('Parametro invalido: '+k); return v;
}
function allowed(p,keys){for(const k of p.keys())if(!keys.includes(k))fail('Parametro desconhecido: '+k);}
function isoDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'2010-01-01'||v>'2099-12-31')fail('Data invalida (AAAA-MM-DD)');const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v)fail('Data invalida');return v;}
function monthRange(v){if(!/^\d{4}-\d{2}$/.test(v))fail('Competencia invalida (AAAA-MM)');const start=isoDate(v+'-01');const d=new Date(start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1,0);return [start,d.toISOString().slice(0,10)];}
function distributor(p){const c=param(p,'cnpj')??CNPJ;if(!/^\d{14}$/.test(c))fail('CNPJ invalido');return c;}
function integer(p,k,def,max){const v=param(p,k);if(v===null)return def;if(!/^\d{1,5}$/.test(v)||Number(v)>max)fail('Limite invalido: '+k);return Number(v);}
async function all(db,sql,args=[]){const result=await db.prepare(sql).bind(...args).all();if(!result.success)throw Error('query_failed');return result.results;}
async function exists(db,c){return (await all(db,'SELECT cnpj FROM distributors WHERE cnpj=?',[c])).length===1;}
// Keep raw decimal strings; exact conversion of BR decimal MWh to kWh.
export function perKwh(raw){
 if(typeof raw!=='string'||raw.length>150)throw Error('invalid_decimal');
 const m=/^([+-]?)(\d+)(?:,(\d+))?(?:[Ee]([+-]?\d+))?$/.exec(raw);
 if(!m)throw Error('invalid_decimal');
 const [,sign,whole,fraction='',exp='0']=m,e=Number(exp);
 if(!Number.isSafeInteger(e)||Math.abs(e)>100)throw Error('invalid_decimal');
 const digits=whole+fraction,point=whole.length+e-3;
 const left=(point<=0?'0':digits.slice(0,point).padEnd(point,'0')).replace(/^0+(?=\d)/,'');
 const right=(point<=0?'0'.repeat(-point)+digits:digits.slice(point)).replace(/0+$/,'');
 return (sign==='-'&&/[1-9]/.test(digits)?'-':'')+left+(right?'.'+right:'');
}
function source(row){return {id:row.source_id,row:row.source_row,url:row.source_url,validation:row.validation??'not_recorded'};}
const fields = {grupo:'subgroup',modalidade:'modality',classe:'class',subclasse:'subclass',detalhe:'detail',posto:'time_slot',unidade:'unit',acessante:'access_agent'};
const sourceJoin=' JOIN tariff_sources s ON s.id=r.source_id LEFT JOIN import_runs i ON i.source_id=r.source_id ';
async function catalog(db,p,components){
 const names=['cnpj','data','base','limite','offset',...Object.keys(fields),...(components?['componente']:[])];allowed(p,names);
 const c=distributor(p),date=isoDate(param(p,'data',true));
 const basis=param(p,'base')??'Tarifa de Aplicação';if(!['Tarifa de Aplicação','Base Econômica'].includes(basis))fail('Base invalida');
 const args=[c,date,date,basis,param(p,'grupo',true)];let where='r.distributor=? AND r.starts_on<=? AND r.ends_on>=? AND r.basis=? AND r.subgroup=?';
 for(const [key,col] of Object.entries(fields)){if(key==='grupo')continue;const v=param(p,key);if(v!==null){where+=' AND r.'+col+'=?';args.push(v);}}
 if(components){const v=param(p,'componente');if(v!==null){where+=' AND r.component=?';args.push(v);}}
 const limit=integer(p,'limite',100,200),offset=integer(p,'offset',0,10000);if(limit<1)fail('Limite deve ser positivo');
 if(!await exists(db,c))return json(404,{ok:false,code:'DISTRIBUIDORA_NAO_ENCONTRADA'});
 const table=components?'tariff_components':'tariff_rates';
 const rows=await all(db,'SELECT r.*,s.url AS source_url,i.status AS validation FROM '+table+' r'+sourceJoin+' WHERE '+where+' ORDER BY r.source_id,r.source_row LIMIT ? OFFSET ?',[...args,limit+1,offset]);
 const more=rows.length>limit;const data=rows.slice(0,limit).map(r=>{
 const {source_url,validation, ...rest}=r;
 return {...rest,provenance:source(r),...(components?(r.unit==='R$/MWh'?{amount_rs_kwh:perKwh(r.amount_raw)}:{}):(r.unit==='MWh'?{te_rs_kwh:perKwh(r.te_raw),tusd_rs_kwh:perKwh(r.tusd_raw)}:{}))};
 });
 return json(200,{ok:true,cnpj:c,date,basis,data,nextOffset:more?offset+limit:null,status:data.length?'found':'missing',note:'Valores sem tributos; linhas distintas nao devem ser somadas automaticamente.'});
}
async function context(db,c,month){
 const year=Number(month.slice(0,4));
 const [flags,taxes,gd,ecr]=await Promise.all([
 all(db,'SELECT f.*,s.url AS source_url FROM tariff_flags f JOIN tariff_sources s ON s.id=f.source_id WHERE month=?',[month]),
 all(db,'SELECT t.*,s.url AS source_url FROM tax_rates t LEFT JOIN tariff_sources s ON s.id=t.source_id WHERE distributor=? AND period=?',[c,month]),
 all(db,'SELECT g.*,s.url AS source_url FROM gd_rules g JOIN tariff_sources s ON s.id=g.source_id WHERE year=?',[year]),
 all(db,'SELECT e.*,s.url AS source_url FROM ecr_factors e JOIN tariff_sources s ON s.id=e.source_id WHERE year=?',[year])
 ]);
 const taxData=['ICMS','PIS','COFINS'].map(t=>taxes.find(x=>x.tax===t)??{tax:t,rate:null,status:'missing',period:month});
 return {flag:flags[0]??{month,flag:null,amount_rs_kwh:null,status:'missing'},taxes:taxData,gdRules:gd,ecr:ecr.map(e=>({...e,usableForBilling:false})),note:'Tributos e elegibilidade exigem validacao por unidade; ECR nesta API e apenas informativo.'};
}
async function reference(db,p){
 allowed(p,['cnpj','competencia']);const c=distributor(p),month=param(p,'competencia',true),[start,end]=monthRange(month);
 if(!await exists(db,c))return json(404,{ok:false,code:'DISTRIBUIDORA_NAO_ENCONTRADA'});
 // Explicit exact B1 residential conventional dimensions, no default selection across variants.
 const rows=await all(db,"SELECT r.*,s.url AS source_url,i.status AS validation FROM tariff_rates r"+sourceJoin+" WHERE r.distributor=? AND r.starts_on<=? AND r.ends_on>=? AND r.basis='Tarifa de Aplicação' AND r.subgroup='B1' AND r.modality='Convencional' AND r.class='Residencial' AND r.subclass='Residencial' AND r.time_slot='Não se aplica' AND r.access_agent='Não se aplica' AND r.unit='MWh' AND r.detail IN ('Não se aplica','SCEE') ORDER BY r.starts_on,r.detail,r.source_row",[c,end,start]);
 const components=await all(db,"SELECT r.*,s.url AS source_url,i.status AS validation FROM tariff_components r"+sourceJoin+" WHERE r.distributor=? AND r.starts_on<=? AND r.ends_on>=? AND r.basis='Tarifa de Aplicação' AND r.subgroup='B1' AND r.modality='Convencional' AND r.class='Residencial' AND r.subclass='Residencial' AND r.time_slot='Não se aplica' AND r.access_agent='Não se aplica' AND r.unit='R$/MWh' AND r.component='TUSD_FioB' AND r.detail IN ('Não se aplica','SCEE')",[c,end,start]);
 const periods=rows.map(r=>{const matches=components.filter(x=>x.starts_on===r.starts_on&&x.ends_on===r.ends_on&&x.detail===r.detail&&x.act===r.act);const f=matches.length===1?matches[0]:null;return {starts_on:r.starts_on,ends_on:r.ends_on,cycle_start:r.starts_on>start?r.starts_on:start,cycle_end:r.ends_on<end?r.ends_on:end,detail:r.detail,act:r.act,te_rs_kwh:perKwh(r.te_raw),tusd_rs_kwh:perKwh(r.tusd_raw),fio_b_rs_kwh:f?perKwh(f.amount_raw):null,fio_b_status:f?f.validation:matches.length?'ambiguous':'missing',provenance:source(r),fio_b_provenance:f?source(f):null};});
 const common=periods.filter(r=>r.detail==='Não se aplica');
 const distinct=new Set(common.map(r=>r.starts_on+'|'+r.ends_on));
 let coverage='missing';if(common.length){let cursor=start,overlap=false,gap=false;for(const r of common){if(r.cycle_start<cursor)overlap=true;if(r.cycle_start>cursor)gap=true;const d=new Date(r.cycle_end+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);const next=d.toISOString().slice(0,10);if(next>cursor)cursor=next;}if(cursor<=end)gap=true;coverage=overlap?'ambiguous':gap?'partial':distinct.size>1?'split':'complete';}
 return json(200,{ok:true,cnpj:c,month,start,end,coverage,periods,...await context(db,c,month),note:'Nao calcula fatura. Vigencias divididas sao retornadas separadamente; nao aplica media automatica.'});
}
export default {async fetch(request,env){
 try {
 const u=new URL(request.url),p=u.searchParams;
 if(request.method!=='GET')return json(405,{ok:false,code:'METHOD_NOT_ALLOWED'});
 if(['/auditoria-fatura','/auditoria.css','/auditoria.js'].includes(u.pathname)){allowed(p,[]);return auditResponse(u.pathname);}
 if(['/painel','/painel.css','/painel.js'].includes(u.pathname)){allowed(p,[]);return panelResponse(u.pathname);}
 if(u.search.length>1600)return json(400,{ok:false,code:'INVALID_QUERY'});
 if(!env.TARIFF_DB)return json(503,{ok:false,code:'DB_UNAVAILABLE'});
 const db=env.TARIFF_DB;
 switch(u.pathname){
 case '/': case '/v1/health': allowed(p,[]);await all(db,'SELECT cnpj FROM distributors LIMIT 1');return json(200,{ok:true,endpoints:['/v1/distribuidoras','/v1/tarifas?data=2026-12-13&grupo=B1','/v1/componentes?data=2026-12-13&grupo=B1&componente=TUSD_FioB','/v1/referencia-b1?competencia=2026-12','/v1/competencia?competencia=2026-12']});
 case '/v1/acervo': {
 allowed(p,[]);
 const [sources,acts,imports,flags]=await Promise.all([
 all(db,'SELECT id,origin,title,url,consulted_on,reference,coverage,status,sha256 FROM tariff_sources ORDER BY id LIMIT 500'),
 all(db,'SELECT id,title,source_id,status,notes FROM regulatory_acts ORDER BY id LIMIT 500'),
 all(db,'SELECT id,source_id,dataset,expected_rows,loaded_rows,status,notes FROM import_runs ORDER BY id LIMIT 200'),
 all(db,'SELECT month,flag,amount_rs_kwh,source_id,evidence FROM tariff_flags ORDER BY month DESC LIMIT 500')
 ]);
 return json(200,{ok:true,sources,acts,imports,flags});
 }
 case '/v1/distribuidoras': allowed(p,[]);return json(200,{ok:true,data:await all(db,'SELECT cnpj,name,uf FROM distributors ORDER BY cnpj LIMIT 200')});
 case '/v1/tarifas': return await catalog(db,p,false);
 case '/v1/componentes': return await catalog(db,p,true);
 case '/v1/referencia-b1': return await reference(db,p);
 case '/v1/competencia': {allowed(p,['cnpj','competencia']);const c=distributor(p),m=param(p,'competencia',true);monthRange(m);if(!await exists(db,c))return json(404,{ok:false,code:'DISTRIBUIDORA_NAO_ENCONTRADA'});return json(200,{ok:true,cnpj:c,month:m,...await context(db,c,m)});}
 default:return json(404,{ok:false,code:'NOT_FOUND'});
 }
 }catch(e){return e instanceof InputError?json(400,{ok:false,code:'INVALID_QUERY',message:e.message}):json(503,{ok:false,code:'DATA_UNAVAILABLE'});}
}};
