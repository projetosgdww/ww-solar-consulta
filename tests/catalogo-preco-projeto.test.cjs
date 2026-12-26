'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../cliente-core.js'),{create}=require('../catalogo-publico.js');
// Composição pública de referência do SKU WW-SOO-00480-T-0030.
const raw={id:'WW-SOO-008',kind:'kit',title:'Kit 4,8 kWp',price:8924.48,active:true,approved:true,
 payload:{potenciaKwp:4.8,geracaoMensalKwh:614.4}};
const details={placas:8,moduloWp:600,moduloFabricante:'TSUN',inversor:'Microinversor Deye S2.25K-G4 220 V',
 tipoRede:'Monofásica 220 V',fixacao:'Metálica mini trilho',componentesIncluidos:[
 '8 × Módulo TSUN 600 W N-Type bifacial','2 × Microinversor Deye S2.25K-G4 220 V',
 '2 × Fixação metálica mini trilho 42 cm para 4 módulos','4 × Conector solar MC4 macho e fêmea',
 '1 × Cabo solar vermelho 4 mm² rolo 25 m','1 × Cabo solar preto 4 mm² rolo 25 m']};
test('catálogo e Economia recebem o mesmo preço com projeto uma única vez',async()=>{
 const db={rpc:async name=>({data:name==='wwsolar_public_kit_codes'?{'WW-SOO-008':'WW-SOO-00480-T-0030'}:[{id:raw.id,details}],error:null})};
 const catalog=create({C,getDb:()=>db,isSoollarDraft:()=>false,fetchResource:async()=>({ok:true,json:async()=>({
  version:1,groups:[],count:0,databaseIdPattern:'^WW-SOO-008$'})})});
 const rows=await catalog.publishedCatalog(catalog.validatePublicItems([raw],3000));
 const [kit]=rows;
 assert.equal(C.publicKitCode(kit.id),'WW-SOO-00480-T-0030');
 assert.equal(kit.price,9324.48);
 assert.equal(kit.projectPricing.priceCents,40000);
 assert.equal(C.includedProjectPrice(kit).price,9324.48);
 assert.equal(raw.price,8924.48);
 assert.equal(C.inverterSizingPolicy(kit.payload).ok,true);
});
test('não sugere kit sem valor de projeto calculável',()=>{
 assert.equal(C.includedProjectPrice({...raw,payload:raw.payload}).price,null);
});

test('prévia da vitrine publicada usa a fonte comercial ao navegar ao catálogo',()=>{
 const fs=require('node:fs'),client=fs.readFileSync('cliente-dev.js','utf8');
 assert.match(client,/GUEST_QUOTE_MODE&&!publishedMode\(\)/);
});
