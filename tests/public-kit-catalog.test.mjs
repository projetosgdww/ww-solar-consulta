import test from 'node:test';
import assert from 'node:assert/strict';
import {isPublicSnapshotId,readSouCatalog} from '../technical-analysis/public-kit-catalog.mjs';
import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';

function fixture(){
 const items=Array.from({length:256},(_,i)=>({
  id:'WW-SE-'+i.toString(16).toUpperCase().padStart(14,'0'),
  kind:'kit',title:'Kit solar',price:20015.54,active:true,approved:false,
  payload:{potenciaKwp:10.455,placas:17,moduloWp:615,moduloFabricante:'TCL',
   inversor:'Solplanet | ASW12K-LT-G2-PRO | 12 kW | Trifásico 380 V',
   tipoRede:'Trifásico 380 V',fixacao:'Gancho para madeira',
   componentesIncluidos:['17 × PAINEL TCL 615W BIFACIAL','1 × Solplanet | ASW12K-LT-G2-PRO | 12 kW | Trifásico 380 V'],
   statusHomologacao:'CANDIDATO_STC'}
 }));
 return {version:'ww-sou-20261219-v2',status:'HOMOLOGACAO',count:items.length,items};
}
test('Sou Energy snapshots retain commercial price and technical status',async()=>{
 const rows=await readSouCatalog(async(url,options)=>{
  assert.match(url,/catalogo\.wwplatform\.com\.br\/dados\/ww-kits-sou-20261219\.json$/);
  assert.equal(options.redirect,'manual');return Response.json(fixture());
 });
 assert.equal(rows.length,256);
 const k=reviewImportedKit(rows[0]);
 assert.equal(k.storedPriceCents,2001554);
 assert.equal(k.suggestions.inverterCount,1);
 assert.equal(k.suggestions.inverterKw,12);
 assert.equal(rows[0].payload.statusHomologacao,'CANDIDATO_STC');
 assert.equal(isPublicSnapshotId(rows[0].id),true);
 assert.equal(isPublicSnapshotId('WW-SE-invalid'),false);
 assert.equal(isPublicSnapshotId('FOTUS-7812-AUXSOL-30X2'),true);
 assert.equal(isPublicSnapshotId('FOTUS-7812-INEXISTENTE'),false);
});
test('invalid Sou Energy snapshots fail closed',async()=>{
 for(const mutate of [d=>d.count--,d=>d.items[1].id=d.items[0].id,
  d=>d.items[0].price=0,d=>d.items[0].payload.potenciaKwp=99,
  d=>d.items[0].payload.statusHomologacao='APPROVED']){
  const d=fixture();mutate(d);
  await assert.rejects(readSouCatalog(async()=>Response.json(d)));
 }
});

import {readPublicKitCatalog} from '../technical-analysis/public-kit-catalog.mjs';
test('propostas acompanha a publicação completa e novos cadastros elegíveis',async()=>{
 const make=(id,status='CANDIDATO_SOO_CC')=>({id,kind:'kit',title:'Kit solar',price:125,active:true,approved:false,
  payload:{placas:2,moduloWp:500,potenciaKwp:1,moduloFabricante:'A',inversor:'B',tipoRede:'220 V',fixacao:'Solo',
   componentesIncluidos:['2 módulos','1 conector MC4','1 cabo solar vermelho','1 cabo solar preto','1 estrutura solo','2 trilhos'],statusHomologacao:status}});
 const sool=make('WW-SOO-FOR-01'),newKit={...make('WW-CAT-NOVO-001'),approved:true};
 const manifest={version:1,databaseIdPattern:'^WW-CAT-',count:1,groups:[{count:1,items:[sool]}]};
 const fetcher=async url=>Response.json(url.includes('wwsolar_public_kit_codes')?{[sool.id]:'WW-SOO-00100-S-0001',[newKit.id]:'WW-FOT-00100-S-0001'}:url.includes('catalogo-publicacao')?manifest:
  url.includes('details_dev')?[{id:newKit.id,details:newKit.payload}]:[newKit]);
 const rows=await readPublicKitCatalog(fetcher,'public-test');
 assert.deepEqual(rows.map(x=>x.id),[sool.id,newKit.id]);
 assert.equal(rows[0].payload.statusHomologacao,'CANDIDATO_SOO_CC');
 assert.equal(rows[0].title,'Kit Solar WW 1 kWp · A 500 Wp · Solo');
 assert.equal(rows[1].title,'Kit Solar WW 1 kWp · A 500 Wp · Solo');
 assert.equal(rows[1].price,125);
});


import {missingComponents} from '../technical-analysis/kit-completeness.mjs';
test('cada componente obrigatório é verificado após enriquecer o cadastro',async()=>{
 const full=['4 módulos','1 conector MC4','1 cabo solar vermelho','1 cabo solar preto','1 estrutura telhado','4 trilhos'];
 const make=id=>({id,kind:'kit',title:'Kit',price:100,active:true,approved:true,
  payload:{placas:4,moduloWp:620,potenciaKwp:2.48,moduloFabricante:'A',inversor:'B',tipoRede:'220 V',fixacao:'Telhado',componentesIncluidos:full}});
 const rows=['WW-CAT-OK','WW-CAT-MC4','WW-CAT-CABO','WW-CAT-EST','WW-CAT-TRILHO'].map(make);
 const overrides=[1,3,4,5];
 overrides.forEach((line,i)=>{rows[i+1].payload={...rows[i+1].payload,componentesIncluidos:full.filter((_,j)=>j!==line&&(line!==4||j!==5))};});
 const manifest={version:1,databaseIdPattern:'^WW-CAT-',count:0,groups:[]};
 const codes=Object.fromEntries(rows.map((r,i)=>[r.id,'WW-FOT-00248-C-000'+i]));
 const fetcher=async url=>Response.json(url.includes('wwsolar_public_kit_codes')?codes:
  url.includes('catalogo-publicacao')?manifest:url.includes('details_dev')?rows.map(r=>({id:r.id,details:r.payload})):rows);
 assert.deepEqual((await readPublicKitCatalog(fetcher,'test')).map(r=>r.id),['WW-CAT-OK']);
 assert.deepEqual(missingComponents({payload:{fixacao:'Solo',componentesIncluidos:['1 microinversor com trilhos','1 RSD perfil']}}),
  ['MC4','cabos CC','estrutura','trilhos']);
});
