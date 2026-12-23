'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const H=require('../hibrido-simulacao.js');
const base={pv:4.34,battery:5.12,inverter:6,chargeLimit:2.56,dischargeLimit:6.144,dod:.8,dischargeEff:.95,inverterEff:.9,chargeEff:.95,aging:1.3,startSoc:.2,targetSoc:1,pvActual:3,localShare:.5,sunHours:4,loads:[{watts:500,qty:1,hours:8}]};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('autonomia e energia usam perdas e margem uma vez',()=>{
 const r=H.calculate(base);near(r.usableAc,5.12*.8*.95*.9/1.3);near(r.hours,r.usableAc/.5);near(r.energy,4);assert.equal(r.requiredBatteries,2);assert.equal(r.energyOk,false);
});
test('recarga usa a diferença de SOC e eficiência de carga',()=>{
 const r=H.calculate(base);near(r.needed,4.096);near(r.chargeHours,4.096/(1.5*.95));assert.equal(r.targetReached,true);near(r.exportEnergy,1.5*4-4.096/.95);
});
test('sem excedente não há recarga',()=>{
 const r=H.calculate({...base,localShare:1});assert.equal(r.chargeHours,Infinity);assert.equal(r.targetReached,false);near(r.stored,0);near(r.exportEnergy,0);
});
test('limita potência de carga e contabiliza excedente durante a carga',()=>{
 const r=H.calculate({...base,pvActual:8,localShare:.5,chargeLimit:1,sunHours:1});
 near(r.chargeInput,1);near(r.stored,.95);near(r.exportEnergy,3);assert.equal(r.targetReached,false);
});
test('limite de potência simultânea respeita inversor e bateria',()=>{
 const r=H.calculate({...base,dischargeLimit:1,loads:[{watts:700,qty:2,hours:1}]});assert.equal(r.powerOk,false);near(r.availablePower,.9);near(r.energy,1.4);
});
test('meta já atingida não consome excedente',()=>{
 const r=H.calculate({...base,startSoc:1,targetSoc:1});near(r.chargeHours,0);near(r.exportEnergy,6);
});
test('rejeita dados inválidos e reserva incoerente',()=>{
 for(const change of [{startSoc:.1},{targetSoc:.1},{chargeEff:0},{loads:[]},{loads:[{watts:10,qty:1.2,hours:1}]},{pvActual:NaN}])assert.throws(()=>H.calculate({...base,...change}));
});
test('página e arquivos fazem parte do build',()=>{
 const html=fs.readFileSync('simulador-hibrido.html','utf8'),build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
 for(const f of ['hibrido-simulacao.js','simulador-hibrido.js','simulador-hibrido.css']){assert.ok(html.includes(f));assert.ok(build.includes(f));}
 assert.ok(fs.readFileSync('baterias-solares.html','utf8').includes('./simulador-hibrido'));
});
test('link do kit exige dados técnicos explícitos e transfere somente valores válidos',()=>{
 const p={pv:4.34,battery:5.12,inverter:6,chargeLimit:2.56,dischargeLimit:6.144};
 assert.deepEqual(H.kitPreset(p),p);assert.equal(H.kitLink({...p,chargeLimit:null}),null);
 const url=new URL(H.kitLink(p),'https://example.test');assert.equal(url.pathname,'/simulador-hibrido');assert.equal(url.searchParams.get('battery'),'5.12');
 assert.equal(H.kitLink({...p,battery:'<script>'}),null);
});

test('interface simples mantém perdas internas e ajustes técnicos recolhidos',()=>{
 const html=fs.readFileSync('simulador-hibrido.html','utf8'),ui=fs.readFileSync('simulador-hibrido.js','utf8');
 assert.ok(html.includes('id="appliance"')&&html.includes('id="qty"')&&html.includes('id="hours"'));
 assert.ok(html.includes('id="watts"'));
 assert.ok(!html.includes('Simular recarga durante o dia'));
 assert.ok(!/id="(?:pvActual|localShare|startSoc|sunHours|charge-time|charge-status|export)"/.test(html+ui));
 assert.ok(!/id="(?:dod|dischargeEff|inverterEff|chargeEff|aging)"/.test(html));
 assert.ok(ui.includes('dischargeEff:.95')&&ui.includes('inverterEff:.9'));
});
test('autonomia respeita tempos diferentes e desligamento das cargas',()=>{
 const loads=[{watts:500,qty:1,hours:8},{watts:120,qty:1,hours:8},{watts:100,qty:1,hours:4}];
 const r=H.calculate({...base,loads});
 near(r.energy,5.36);assert.equal(r.requiredBatteries,2);near(r.hours,r.usableAc/.72);assert.equal(r.completed,false);
 const two=H.calculate({...base,loads,battery:10.24});
 near(two.hours,8);assert.equal(two.completed,true);
 const later=H.calculate({...base,loads:[{watts:500,qty:1,hours:8},{watts:100,qty:1,hours:1}]});
 near(later.hours,1+(later.usableAc-.6)/.5);
});
test('cards híbridos recebem link com dados válidos ou configuração manual',()=>{
 const p={pv:4.34,battery:5.12,inverter:6,chargeLimit:2.56,dischargeLimit:6.144};
 assert.equal(H.cardKitLink({hibrido:p}),H.kitLink(p));
 assert.equal(H.cardKitLink({inversor:'Deye híbrido 7,5 kW'}),'./simulador-hibrido?manual=1');
 assert.equal(H.cardKitLink({inversor:'Deye on-grid 5 kW'}),null);
 assert.equal(H.cardKitLink({hibrido:{battery:5}}),null);
 const js=fs.readFileSync('cliente-dev.js','utf8');
 assert.ok(js.includes('cardKitLink(x)')&&js.includes('Calcular autonomia'));
});
