'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../consumo-core.js');
const html=fs.readFileSync('cliente-dev.html','utf8');
const js=fs.readFileSync('consumo-ui.js','utf8');
const build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
test('potência média não é apresentada como fato; dados reais estão vinculados ao modelo',()=>{
 assert.ok(C.appliances.length>=35);
 const ids=C.appliances.map(x=>x.id);
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(!C.appliances.some(x=>/antig|hist[oó]ric/i.test(x.label)));
 assert.ok(!JSON.stringify(C.appliances).includes('Solucoes_Energeticas_para_a_Amazonia'));
 assert.equal(C.appliances.find(x=>x.id==='ventilador').watts,140);
 assert.equal(C.appliances.find(x=>x.id==='liquidificador').watts,550);
 assert.equal(C.appliances.find(x=>x.id==='airfryer').watts,1500);
 for(const x of C.appliances){
  if(x.manual){assert.equal(x.watts,undefined);assert.equal(x.monthlyKwh,undefined);}
  else if(x.basis==='estimativa'){assert.ok(x.watts>0);assert.ok(x.note);assert.equal(x.model,undefined);}
  else {assert.ok(x.model);assert.match(x.sourceUrl,/^https:\/\//);}
 }
});
test('mantém itens das imagens e os da V1 com duplicações mescladas',()=>{
 const must=['churrasqueira','chuveiro','pc-escritorio','pc-gamer','pc-extremo','notebook-comum','notebook-gamer','enceradeira','espremedor','exhaustor','ferro','fogao','forno','microondas','freezer','frigobar','geladeira','lavadora','liquidificador','lampada','monitor','multiprocessador','panela','prancha','sanduicheira','secador','televisao','ventilador','videogame','som','ar-9000','ar-12000','ar-18000','ar-24000','aspirador','batedeira','bomba','cafeteira','airfryer','outro'];
 for(const id of must)assert.ok(C.appliances.some(x=>x.id===id),id);
});
test('cálculos distintos para Watts, kWh por mês e kWh por ciclo',()=>{
 assert.equal(C.calculate({watts:100,quantity:2,hours:5,days:7}),30);
 assert.equal(C.calculateMonthly({monthlyKwh:31.3,quantity:2}),62.6);
 assert.ok(Math.abs(C.calculateCycles({cycleKwh:.43,cyclesPerWeek:3,quantity:1})-(.43*3*30/7))<1e-10);
 assert.equal(C.calculateCycles({cycleKwh:.43,cyclesPerWeek:0,quantity:1}),null);
 assert.equal(C.calculate({watts:0,quantity:1,hours:5,days:7}),null);
});
test('interface não inventa potência; sem login e sem alterar carrinho',()=>{
 assert.match(js,/details\.open=!!item\.manual/);
 assert.match(js,/Modelo específico ainda não verificado/);
 assert.match(js,/source\.append\(link\)/);
 assert.match(js,/calculateCycles/);
 assert.match(html,/id="ww-consumo-cycle-row"/);
 assert.match(html,/consumo-core\.js\?v=20261117-consumo-v3/);
 assert.match(html,/consumo-ui\.js\?v=20261117-consumo-v3/);
 assert.match(html,/fichas dos fabricantes/);
 assert.doesNotMatch(html,/tabela histórica do MME/);
 assert.doesNotMatch(js,/supabase|wwsolar_carts|localStorage|fetch\(/i);
 assert.match(build,/'consumo-core\.js','consumo-ui\.js'/);
});

test('PCs e notebooks têm wattagem fixa editável sem intervalos exibidos',()=>{
 const expected={'notebook-comum':50,'notebook-gamer':200,'pc-escritorio':225,'pc-gamer':550,'pc-extremo':950};
 for(const [id,watts] of Object.entries(expected)){
  const item=C.appliances.find(x=>x.id===id);
  assert.equal(item.watts,watts);assert.equal(item.basis,'estimativa');
  assert.equal(item.mode,'watts');
 }
 assert.ok(!C.appliances.some(x=>x.id==='computador-perifericos'));
 assert.equal(C.appliances.find(x=>x.id==='airfryer').label,'Air fryer');
});
test('condicionadores de ar referenciam modelos 2025 e potência elétrica em carga total',()=>{
 const models=[
 ['ar-9000',780,'ZICST9QF-02'],
 ['ar-12000',1172,'LCST12QF-02I'],
 ['ar-18000',1691,'LCS18F'],
 ['ar-24000',2197,'ZICST24QF-02']
 ];
 for(const [id,watts,model] of models){
  const item=C.appliances.find(x=>x.id===id);
  assert.equal(item.watts,watts);assert.match(item.model,new RegExp(model));
  assert.equal(item.basis,'inmetro');assert.equal(item.variable,true);
  assert.match(item.source,/31\/12\/2025/);assert.match(item.source,/carga total/);
 }
 assert.match(js,/Ar-condicionado inverter varia/);
});

test('sugestão utiliza catálogo real com geração igual ou superior, sem inventar produto',()=>{
 const catalog=require('../cliente-core.js');
 const kits=[
  {id:'KIT-300',kind:'kit',active:true,approved:true,price:4300,title:'Kit 300',payload:{potenciaKwp:2.4}},
  {id:'KIT-450',kind:'kit',active:true,approved:true,price:6200,title:'Kit 450',payload:{potenciaKwp:3.6}},
  {id:'KIT-INATIVO',kind:'kit',active:false,approved:true,price:100,title:'Inativo',payload:{potenciaKwp:3}},
 ];
 assert.equal(catalog.recommendedKit(kits,385)?.id,'KIT-450');
 assert.equal(catalog.recommendedKit(kits,900),null);
 assert.equal(catalog.estimatedGeneration(kits[1]),460.8);
 const app=fs.readFileSync('cliente-dev.js','utf8');
 assert.match(app,/wwsolar:consumo-recommend/);
 assert.match(app,/C\.recommendedKit\(products\.filter\(recommendableKit\),target,\{includeHomologationCandidates:true\}\)/);
 assert.match(app,/wwsolar:consumo-open-kit/);
 assert.match(app,/setTarget\(Math\.round\(kwh\),true\)/);
 assert.match(js,/wwsolar:consumo-result/);
 assert.match(js,/wwsolar:consumo-open-kit/);
 assert.match(html,/id="ww-consumo-suggestion"/);
 assert.match(html,/id="ww-consumo-find-kit"/);
 assert.match(html,/Prévia comercial/);
 assert.match(js,/https:\/\/wa\.me\/5585992723637/);
 assert.doesNotMatch(js,/\.insert\(|\.update\(|\.upsert\(|wwsolar-quote/);
});


test('limite de geração acompanha kits ativos e aprovados, preserva sincronismo e pedido externo',()=>{
 const vm=require('node:vm'),app=fs.readFileSync('cliente-dev.js','utf8'),html=fs.readFileSync('cliente-dev.html','utf8'),C=require('../cliente-core.js');
 const start=app.indexOf('  const TARGET_MIN='),end=app.indexOf('  function clearTarget(){',start);
 assert.ok(start>=0&&end>start);assert.match(html,/id="client-target-slider"[^>]*step="1"/);assert.match(html,/id="client-target-max"/);
 const elements=new Map(),$=id=>{if(!elements.has(id))elements.set(id,{style:{setProperty(k,v){this[k]=v}}});return elements.get(id);};
 const S={target:300,kind:'kit'},kit=(kwp,active=true,approved=true)=>({kind:'kit',active,approved,price:1,payload:{potenciaKwp:kwp}});
 let rows=[kit(78.74),kit(90,false),kit(100,true,false),{kind:'piece',active:true,approved:true,price:1,payload:{potenciaKwp:99}}];
 const ctx={S,C,$,available:()=>rows.filter(p=>p.active&&p.approved&&p.price>0),number:n=>n.toLocaleString('pt-BR'),renderRecommendation(){},renderProducts(){}};
 vm.runInNewContext(app.slice(start,end)+'\nthis.setTarget=setTarget;this.syncTargetRange=syncTargetRange;this.catalogTargetMax=catalogTargetMax;',ctx);
 assert.equal(ctx.catalogTargetMax(),10100);ctx.setTarget(10000);assert.equal(S.target,10000);assert.equal($('client-target').value,'10000');assert.equal($('client-target-slider').value,'10000');assert.equal($('client-target-slider').max,'10000');assert.equal($('client-target-max').textContent,'10.000 kWh');
 ctx.setTarget(10079);assert.equal(S.target,10079);assert.equal($('client-target-slider').value,'10000');
 ctx.setTarget(12000);assert.equal(S.target,12000);assert.equal($('client-target-slider').value,'10000');
 ctx.setTarget(15000,true);assert.equal(S.target,15000);assert.equal($('client-target-slider').max,'10000');assert.equal($('client-target-slider').value,'10000');
 ctx.setTarget(10000);assert.equal($('client-target-slider').max,'10000');
 rows=[kit(20)];ctx.syncTargetRange();assert.equal(S.target,10000);assert.equal($('client-target-max').textContent,'10.000 kWh');
 rows=[{kind:'kit',active:true,approved:true,price:1,payload:{placas:200,moduloWp:620}}];ctx.syncTargetRange();assert.equal(ctx.catalogTargetMax(),15900);assert.equal($('client-target').max,'100000');
 rows=[];assert.equal(ctx.catalogTargetMax(),2200);
});

 test('recomendação inclui somente o Soollar com composição conferida sem liberar carrinho',()=>{
  const app=fs.readFileSync('cliente-dev.js','utf8');
  const match=app.match(/const recommendableKit=p=>[^;]+;/);
  assert.ok(match);
  const eligible=Function('quotableProduct','isSoollarReviewed',match[0]+'return recommendableKit;')(
    p=>p.status==='normal',p=>p.id==='WW-SOO-FOR-07'&&p.status==='conferida');
  assert.equal(eligible({kind:'kit',id:'WW-SOO-FOR-07',status:'conferida'}),true);
  assert.equal(eligible({kind:'kit',id:'WW-SOO-FOR-08',status:'rascunho'}),false);
  assert.equal(eligible({kind:'piece',status:'normal'}),false);
  assert.match(app,/p\.id===id&&recommendableKit\(p\)/);
 });
