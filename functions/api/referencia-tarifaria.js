import snapshot from '../../tarifas/referencia-b1-snapshot.mjs';
const official='catalogo.wwplatform.com.br';
const preview=/^(?:feat-auditoria-catalogo-dev|[a-f0-9]{8})\.ww-solar\.pages\.dev$/;
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
const sources=new Map(snapshot.sources.map(s=>[s.id,s]));
// Converte R$/MWh para R$/kWh por deslocamento decimal exato, sem ponto flutuante.
export function perKwh(raw){
 const match=/^(-?)(\d+)(?:,(\d+))?$/.exec(raw);
 if(!match)throw Error('invalid_decimal');
 const [,sign,whole,frac='']=match, digits=whole.padStart(4,'0')+frac;
 const offset=whole.padStart(4,'0').length-3;
 const integer=digits.slice(0,offset).replace(/^0+(?=\d)/,'');
 const fraction=digits.slice(offset).replace(/0+$/,'');
 return (sign&&(integer!=='0'||fraction)?sign:'')+integer+(fraction?'.'+fraction:'');
}
function provenance(id,row){
 const s=sources.get(id);if(!s||!s.sha256)throw Error('invalid_source');
 return {id,row,url:s.url,source_sha256:s.sha256,validation:'verified'};
}
export function reference(month){
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw Error('invalid_month');
 const start=month+'-01',year=Number(month.slice(0,4)),m=Number(month.slice(5));
 const end=month+'-'+String(new Date(Date.UTC(year,m,0)).getUTCDate()).padStart(2,'0');
 const rates=snapshot.rates.filter(r=>r.starts_on<=end&&r.ends_on>=start);
 const periods=rates.map(r=>({
  starts_on:r.starts_on,ends_on:r.ends_on,cycle_start:r.starts_on>start?r.starts_on:start,
  cycle_end:r.ends_on<end?r.ends_on:end,detail:r.detail,act:r.act,
  te_rs_kwh:perKwh(r.te_raw),tusd_rs_kwh:perKwh(r.tusd_raw),provenance:provenance(r.source_id,r.source_row),
  fio_b_rs_kwh:r.fio_b?perKwh(r.fio_b.amount_raw):null,
  fio_b_status:r.fio_b?'verified':'unverified',
  fio_b_provenance:r.fio_b?provenance(r.fio_b.source_id,r.fio_b.source_row):null
 }));
 // Não inventar média em mês de mudança nem completar vigência ausente.
 const common=periods.filter(r=>r.detail==='Não se aplica');
 const coverage=common.length===1&&common[0].cycle_start===start&&common[0].cycle_end===end?'complete':common.length>1?'split':common.length?'partial':'missing';
 const f=snapshot.flags.find(x=>x.month===month);
 const flag=f?{...f,source_url:sources.get(f.source_id)?.url??null}:null;
 return {api:'ww-referencia-tarifaria',version:snapshot.version,snapshot_as_of:snapshot.snapshot_as_of,
  billingReady:false,cnpj:snapshot.distributor_cnpj,scope:snapshot.scope,month,start,end,coverage,periods,flag,
  taxes:['ICMS','PIS','COFINS'].map(tax=>({tax,rate:null,status:'not_verified'})),
  note:'Referência pública sem tributos e sem cálculo de fatura. Não estima ECR, CIP ou créditos. Consulte as condições de vigência. Dados congelados na data do snapshot; não são atualização em tempo real.'};
}
export function handle(request){
 const u=new URL(request.url),prod=u.hostname===official,dev=preview.test(u.hostname);
 if(!prod&&!dev)return reply({ok:false,code:'UNKNOWN_ENVIRONMENT'},404);
 if(request.method!=='GET')return reply({ok:false,code:'METHOD_NOT_ALLOWED'},405);
 const values=u.searchParams.getAll('competencia'),month=values[0];
 if([...u.searchParams.keys()].length!==1||values.length!==1||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month??''))return reply({ok:false,code:'INVALID_MONTH'},400);
 try{
  const ref=reference(month);
  if(ref.coverage==='missing')return reply({ok:false,code:'REFERENCE_NOT_COVERED',environment:prod?'PROD':'DEV',month,snapshot_as_of:snapshot.snapshot_as_of},404);
  return reply({ok:true,environment:prod?'PROD':'DEV',...ref});
 }catch{return reply({ok:false,code:'REFERENCE_UNAVAILABLE'},503);}
}
export function onRequest({request}){return handle(request);}
