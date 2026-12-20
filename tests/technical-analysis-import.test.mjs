import test from 'node:test';import assert from 'node:assert/strict';import {reviewImportedKit,commercialKitIssue,technicalKitIssue,readApprovedKits,syntheticKits} from '../technical-analysis/catalog-import.mjs';import {lookupTechnicalSku,technicalInventory} from '../technical-analysis/technical-inventory.mjs';
import {createRequire} from 'node:module';
const networkCalculator=createRequire(import.meta.url)('../padrao-entrada-enel-ce.js');
test('proposal freezes only the catalog inputs for RDA and uses the same cable calculator',()=>{
 const row={id:'FOTUS-4200-AUXSOL-5',payload:{tipoRede:'Monofásico 220 V',inversor:'Auxsol 5 kW (ASN-5SL-G2), monofásico 220 V',componentesIncluidos:['7 × módulos 600 W','1 × inversor Auxsol 5 kW (ASN-5SL-G2)','1 × kit telhado'],privateCostCents:12345}};
 const input=reviewImportedKit({...row,kind:'kit',title:'Kit 4,20 kWp',active:true,approved:true,price:10000,payload:{...row.payload,placas:7,moduloWp:600,potenciaKwp:4.2,moduloFabricante:'PULLING ENERGY',quantidadeInversores:1,fixacao:'Telhado'}}).connectionKit;
 assert.deepEqual(input,{id:row.id,payload:{tipoRede:row.payload.tipoRede,inversor:row.payload.inversor,componentesIncluidos:[row.payload.componentesIncluidos[1]]}});
 const category=networkCalculator.avaliarKit(input);
 assert.equal(category.status,'referencia');assert.equal(category.categoria.categoria,'A2');
 assert.equal(networkCalculator.estimarSaida({fases:category.fases,metros:15,disjuntor:category.categoria.disjuntor,temperatura:40,limite:2}).sec,6);
});
test('import keeps composition and does not guess model or cost',()=>{const q=reviewImportedKit({...syntheticKits[0],price:20000});assert.equal(q.suggestions.moduleCount,20);assert.equal(q.suggestions.structureCount,3);assert.equal(q.suggestions.protectionCount,1);assert.equal(q.suggestions.inverterKw,8);assert.equal(q.suggestions.costReais,'');assert.equal(q.lines.length,5);assert.equal(q.moduleReference,null);});
test('references are SKU-specific and never automatically approved',()=>{assert.equal(technicalInventory().length,9);assert.equal(lookupTechnicalSku('PAV-037').specs.maxDcW,10200);assert.equal(lookupTechnicalSku('PAV-040').specs.maxDcW,15000);assert.equal(lookupTechnicalSku('PAV-037').verified,false);assert.equal(lookupTechnicalSku('PAV-044').verified,false);assert.equal(lookupTechnicalSku('PAV-999'),null);const r=structuredClone(syntheticKits[0]);r.payload.moduleSku='PAV-044';assert.equal(reviewImportedKit(r).moduleReference.sku,'PAV-044');assert.equal(reviewImportedKit(r).suggestions.moduleModel,'500 W (referência comercial — código pendente)');assert.equal(reviewImportedKit(r).moduleIdentity.confidence,'commercial');});
test('client cannot query administrative catalog adapter',async()=>{let queried=false;const db={auth:{getUser:async()=>({data:{user:{app_metadata:{wwsolar_role:'client'}}}})},from:()=>{queried=true;throw Error('unexpected')}};await assert.rejects(()=>readApprovedKits(db),/não autorizada/);assert.equal(queried,false);});
test('authorized adapter pages through all approved kit rows',async()=>{
 const calls=[];
 const kits=Array.from({length:201},(_,i)=>({...syntheticKits[0],id:'KIT-'+i}));
 const chain={select:()=>chain,eq:(k,v)=>{calls.push(['eq',k,v]);return chain;},order:()=>chain,
  range:async(start,end)=>{calls.push(['range',start,end]);return {data:[...kits,{...kits[0],active:false}].slice(start,end+1)};}};
 const db={auth:{getUser:async()=>({data:{user:{app_metadata:{wwsolar_role:'admin'}}}})},from:()=>chain};
 assert.deepEqual(await readApprovedKits(db),kits);
 assert.deepEqual(calls.filter(x=>x[0]==='range'),[['range',0,199],['range',200,399]]);
 assert.ok(calls.some(x=>x[0]==='eq'&&x[1]==='approved'&&x[2]===true));
});

import {inferCommercialFields,autoEngineeringForKit} from '../technical-analysis/auto-engineering.mjs';
test('Fotus Solplanet 60kW 127 x 620W is autofilled with documented partial MPPT proposal',()=>{
 const row={id:'SOLPLANET-60KW-78740-PRATYC',kind:'kit',title:'Kit solar 78,74 kWp',price:159766.25,active:true,approved:true,payload:{placas:127,moduloWp:620,potenciaKwp:78.74,moduloFabricante:'SOLAR N PLUS',inversor:'Solplanet ASW 60 kW (LTG3), trifásico 380 V, 5 MPPT, AFCI',quantidadeInversores:1,fixacao:'Estrutura de solo PRATYC para 8 módulos; compatibilidade e fundação a confirmar',componentesIncluidos:['127 × módulo Solar N Plus 620 W N-Type bifacial, cabo 300 mm, frame de fibra de vidro','1 × inversor Solplanet ASW 60 kW (LTG3)','2 × string box Clamper 6E/6S DC 1040 V','16 × kit estrutura de solo PRATYC para 8 módulos']}};
 const r=reviewImportedKit(row),s=r.suggestions,e=r.engineering;
 assert.equal(s.moduleModel,'SP-N16B/132HG620W');assert.equal(s.inverterModel,'ASW60K-LT-G3');assert.equal(s.inverterKw,60);assert.equal(s.inverterManufacturer,'Solplanet');assert.equal(s.structureCount,16);assert.equal(s.protectionCount,2);assert.equal(s.structureManufacturer,'PRATYC');assert.equal(s.protectionManufacturer,'Clamper');
 assert.equal(e.status,'preliminary_unvalidated');assert.equal(e.layout.strings,7);assert.equal(e.layout.mppts.reduce((n,v)=>n+v.modules,0),127);assert.equal(e.layout.mppts.length,5);assert.equal(e.layout.protectionVoltageLimitV,1000);
 assert.equal(e.module.vmpTempCoefficient,null);assert.ok(e.layout.mppts.every(m=>m.vocCold<=1000&&m.impTotal<=m.maxImp&&m.iscTotal<=m.maxIsc));
 assert.equal(r.priceCents,15976625);
});
test('Auxsol 15 kW and composite Ronma combine the documented candidates',()=>{
 const row={id:'AUXSOL-15KW-16120',kind:'kit',title:'Kit 16,12 kWp',price:50000,active:true,approved:true,payload:{placas:26,moduloWp:620,potenciaKwp:16.12,moduloFabricante:'RONMA SOLAR',inversor:'Auxsol 15 kW (TL-G2), trifásico 380 V, 2 MPPT',quantidadeInversores:1,fixacao:'Telhado cerâmico CCM, fixação lateral',componentesIncluidos:['26 × módulo RONMA SOLAR 620W N-TYPE BIFACIAL FRAME COMPÓSITO V2','1 × inversor Auxsol 15 kW (TL-G2)','1 string box Embrastec 3E/3S','7 × kit telhado cerâmico CCM, fixação lateral para 4 módulos']}};
 const r=reviewImportedKit(row);
 assert.equal(r.suggestions.inverterKw,15);assert.equal(r.suggestions.inverterManufacturer,'Auxsol');assert.equal(r.suggestions.structureCount,7);assert.equal(r.suggestions.protectionCount,1);assert.equal(r.suggestions.protectionManufacturer,'Embrastec');
 assert.equal(r.engineering.status,'preliminary_unvalidated');
 assert.deepEqual(r.engineering.inverter.stringsByMppt,[2,1]);
 assert.deepEqual(r.engineering.layout.mppts.map(x=>x.modules),[13,13]);
 assert.equal(r.engineering.module.voc,49.60);
 assert.equal(r.engineering.layout.protectionVoltageLimitV,1040);
 assert.equal(commercialKitIssue(r),null);
 row.payload.componentesIncluidos[0]=row.payload.componentesIncluidos[0].replace('COMPÓSITO','ALUMÍNIO');
 assert.equal(reviewImportedKit(row).engineering,null);
});
test('technical findings do not prevent a separately approved catalog price',()=>{
 const row={id:'FOTUS-2400-AUXSOL-3',kind:'kit',title:'Kit 2,40 kWp',price:10000,active:true,approved:true,payload:{
  placas:4,moduloWp:600,potenciaKwp:2.4,moduloFabricante:'PULLING ENERGY',tipoModulo:'N-Type bifacial 600 W',
  inversor:'Auxsol 3 kW (SL)',quantidadeInversores:1,fixacao:'Telhado cerâmico para 4 módulos',
  componentesIncluidos:['4 × módulos PULLING ENERGY 600 W N-Type bifacial','1 × inversor Auxsol 3 kW (SL)',
   '1 × string box Embrastec 1E/1S','1 × kit telhado cerâmico CCM para 4 módulos']
 }};
 const r=reviewImportedKit(row);
 assert.equal(r.engineering.moduleCandidates.length,3);
 assert.equal(r.engineering.layout.protectionVoltageLimitV,1040);
 assert.equal(r.engineering.layout.status,'preliminary_unvalidated');
 assert.equal(commercialKitIssue(r),null);
 const other=structuredClone(row);other.payload.inversor='Solis 3 kW (S6-GR1P-M)';
 assert.equal(commercialKitIssue(reviewImportedKit(other)),null);
 assert.equal(technicalKitIssue(reviewImportedKit(other)),'Limite elétrico excedido no cenário analisado.');
 const unknownBox=structuredClone(row);unknownBox.payload.componentesIncluidos[2]='1 × string box Embrastec 4E/4S';
 assert.equal(commercialKitIssue(reviewImportedKit(unknownBox)),null);
 assert.equal(technicalKitIssue(reviewImportedKit(unknownBox)),'Confirmar o código e os limites da string box.');
});
test('no guessed model from loose wattage without matching supplier family',()=>{
 const row=structuredClone(syntheticKits[0]);row.payload.inversor='Inversor 8 kW sem modelo';row.payload.moduloFabricante='OUTRA MARCA';const a=inferCommercialFields(row);assert.equal(a.inverterKw,8);assert.equal(autoEngineeringForKit(row),null);assert.equal(a.moduleModel.includes('SP-N16B'),false);
});
test('Fotus compositions restore documented quantities for the matching kit only',()=>{
 const row={...structuredClone(syntheticKits[0]),id:'FOTUS-3600-DEYE-3',payload:{
  placas:6,moduloWp:600,potenciaKwp:3.6,moduloFabricante:'PULLING ENERGY',inversor:'Deye 3 kW',quantidadeInversores:1,
  fixacao:'telhado cerâmico',componentesIncluidos:['6 módulos PULLING ENERGY 600 W','Fixação para telhado cerâmico','Perfis de alumínio']
 }};
 const reviewed=reviewImportedKit(row);
 assert.match(reviewed.compositionSource,/15\/11\/2026.*140437/);
 assert.equal(reviewed.suggestions.structureCount,2);
 assert.equal(reviewed.structureAnalysis.capacityPerSet,4);
 assert.equal(reviewed.structureAnalysis.totalCapacity,8);
 assert.equal(reviewed.readiness.structure,'sufficient');
 assert.equal(reviewed.suggestions.protectionCount,1);
 assert.equal(reviewed.suggestions.protectionModel,'string box Embrastec 1E/1S');
 assert.ok(reviewed.lines.some(line=>line.startsWith('6 × trilho')));
 assert.equal(row.payload.componentesIncluidos.length,3);
 const other=reviewImportedKit({...row,id:'FOTUS-4200-DEYE-3',payload:{...row.payload,placas:7,potenciaKwp:4.2}});
 assert.equal(other.structureAnalysis.totalCapacity,null);
 assert.equal(other.suggestions.protectionCount,0);
 row.payload.componentesIncluidos.push('3 × kit telhado cerâmico CCM para 2 módulos');
 const updated=reviewImportedKit(row);
 assert.equal(updated.compositionSource,undefined);
 assert.equal(updated.suggestions.structureCount,3);
 assert.equal(updated.structureAnalysis.totalCapacity,6);
});
test('Leapton 7.3 kW supports a conditional two-MPPT layout for the 9.45 kWp kit',()=>{
 const row={...structuredClone(syntheticKits[0]),id:'LEAPTON-7P3KW-9450',payload:{
  placas:15,moduloWp:630,potenciaKwp:9.45,moduloFabricante:'PULLING ENERGY',
  inversor:'Leapton 7,3 kW (S1X-K1P-Y), monofásico 220 V, 2 MPPT, AFCI',quantidadeInversores:1,
  componentesIncluidos:['15 × módulo PULLING ENERGY 630W N-TYPE BIFACIAL FRAME DE FIBRA DE VIDRO']
 }};
 const r=reviewImportedKit(row), e=r.engineering;
 assert.equal(r.suggestions.inverterModel,'S1X-7.3K1P-Y');
 assert.equal(e.inverter.maxDcW,14600);
 assert.equal(e.inverter.maxDcV,600);
 assert.equal(e.inverter.minInputV,50);
 assert.equal(e.inverter.startupV,undefined);
 assert.equal(e.layout.status,'preliminary_unvalidated');
 assert.deepEqual(e.layout.mppts.map(x=>[x.strings,x.modules]),[[1,7],[1,8]]);
 assert.ok(e.layout.mppts.every(x=>x.vocCold<600&&x.vmpStc>=50));
 assert.match(e.inverter.currentScopeNote,/por MPPT ou totais/);
 assert.ok(r.readiness.requirements.includes(e.inverter.currentScopeNote));
 assert.equal(r.suggestions.protectionCount,0);
 assert.equal(e.layout.protectionVoltageLimitV,null);
 row.payload.inversor='Leapton 7,5 kW S1X-7.5K1P-Y';
 assert.equal(reviewImportedKit(row).engineering,null);
});

test('Fotus current component quantities and GoodWe GW5KW labels are imported without guessing',()=>{
 const row={id:'FOTUS-DEV-TEST',kind:'kit',title:'Kit 6.20 kWp',price:9000,active:true,approved:true,payload:{placas:10,moduloWp:620,potenciaKwp:6.2,moduloFabricante:'Solar N Plus',inversor:'INVERSOR GOODWE GW5KW (DNS-G40) MONOFASICO 220V (2 MPPT) c/ AFCI -',fixacao:'Cerâmico · CCM',componentesIncluidos:['10 × SOLAR N PLUS 620W','1 × INVERSOR GOODWE GW5KW (DNS-G40) MONOFASICO 220V (2 MPPT) c/ AFCI -','1 × KIT TELHADO CERAMICO']}};
 const q=reviewImportedKit(row);assert.equal(q.suggestions.inverterCount,1);assert.equal(q.suggestions.inverterKw,5);assert.deepEqual(q.lines,row.payload.componentesIncluidos);
 const micro={...row,payload:{...row.payload,inversor:'MICRO INVERSOR TSUNESS 2.25KW (TSOL-MX2250)',componentesIncluidos:['10 × SOLAR N PLUS 620W','3 × MICRO INVERSOR TSUNESS 2.25KW (TSOL-MX2250)','3 × KIT FIXAÇÃO DE MICRO INVERSOR | CCM']}};
 assert.equal(reviewImportedKit(micro).suggestions.inverterCount,3);
 const ambiguous={...micro,payload:{...micro.payload,componentesIncluidos:[...micro.payload.componentesIncluidos,'1 × MICRO INVERSOR TSUNESS 2.25KW']}};
 assert.equal(reviewImportedKit(ambiguous).suggestions.inverterCount,'');
});
import {connectionKitForProposal} from '../technical-analysis/catalog-import.mjs';
test('RDA preserva a linha de inversores com fabricante primeiro sem incluir preços',()=>{
 const row={id:'WW-SE-TESTE',payload:{inversor:'Auxsol | ASN-30TL-G2 | 2 × 30 kW | Trifásico 380 V',
  componentesIncluidos:['127 × módulo 620 W','2 × Auxsol | ASN-30TL-G2 | 2 × 30 kW | Trifásico 380 V','1 × estrutura'],
  custo:12345}};
 const kit=connectionKitForProposal(row);
 assert.deepEqual(kit.payload.componentesIncluidos,[row.payload.componentesIncluidos[1]]);
 assert.equal(kit.payload.custo,undefined);
});
