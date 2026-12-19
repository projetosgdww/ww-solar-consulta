import {readFotusCatalog,EXTRA_WW_CODES} from './fotus-catalog.mjs';
export function isPublicSnapshotId(id){
 return typeof id==='string'&&(id.startsWith('FOTUS-DEV-')||Object.hasOwn(EXTRA_WW_CODES,id)||/^WW-SE-[A-F0-9]{14}$/.test(id));
}
export async function readSouCatalog(fetcher){
 const r=await fetcher('https://catalogo.wwplatform.com.br/dados/ww-kits-sou-20261219.json',{redirect:'manual'});
 if(!r.ok)throw Error('Catálogo Sou Energy indisponível');
 const d=await r.json();
 const expected=({'ww-sou-20261219-v1':252,'ww-sou-20261219-v2':256})[d.version];
 if(!Number.isSafeInteger(expected)||d.status!=='HOMOLOGACAO'||d.count!==expected||!Array.isArray(d.items)||d.items.length!==expected)throw Error('Catálogo Sou Energy inválido');
 const seen=new Set();
 return d.items.map(p=>{
  const q=p?.payload;
  if(!/^WW-SE-[A-F0-9]{14}$/.test(p?.id||'')||seen.has(p.id)||p.kind!=='kit'||p.active!==true||p.approved!==false||
   !Number.isFinite(p.price)||p.price<=0||!q||q.statusHomologacao!=='CANDIDATO_STC'||
   !Number.isSafeInteger(q.placas)||q.placas<1||!Number.isFinite(q.moduloWp)||q.moduloWp<=0||
   !Number.isFinite(q.potenciaKwp)||Math.abs(q.potenciaKwp-q.placas*q.moduloWp/1000)>.02||
   !q.moduloFabricante||!q.inversor||!q.tipoRede||!q.fixacao||!Array.isArray(q.componentesIncluidos)||
   !q.componentesIncluidos.length||q.componentesIncluidos.some(v=>typeof v!=='string'||!v.trim()))throw Error('Kit Sou Energy inválido');
  seen.add(p.id);
  return {...p,approved:true};
 });
}
export async function readPublicKitCatalog(fetcher){
 const groups=await Promise.all([readFotusCatalog(fetcher),readSouCatalog(fetcher)]);
 const rows=groups.flat();
 if(new Set(rows.map(p=>p.id)).size!==rows.length)throw Error('Kit duplicado');
 return rows;
}
