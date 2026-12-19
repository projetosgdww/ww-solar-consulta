'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../padrao-entrada-enel-ce.js');
const kit=(ca,tipoRede,inversor='')=>({id:'FOTUS-4200-SOLIS-'+ca,payload:{tipoRede,inversor,potenciaKwp:4.2}});
test('11 categorias, potência CA do SKU e comparação nominal sem estimar overload',()=>{
 assert.equal(P.rows.length,11);assert.equal(P.avaliarKit(kit('3','Monofásico')).categoria.categoria,'A1');
 const r=P.avaliarKit(kit('5','Monofásico 220 V'));assert.equal(r.ca,5);assert.equal(r.categoria.categoria,'A2');assert.ok(Math.abs(r.corrente-5000/220)<1e-9);
 assert.equal(P.avaliarKit(kit('8','Monofásico')).categoria.categoria,'A3');
 assert.equal(P.avaliarKit(kit('40','Trifásico 380 V')).categoria.categoria,'C5');
 assert.equal(P.avaliarKit(kit('75','Trifásico')).status,'insuficiente');
 assert.equal(P.avaliarKit(kit('60','Trifásico')).categoria.entrada,'35 (25)');
});
test('não presume fases, potência, tensão ou distribuição de microinversores',()=>{
 assert.equal(P.avaliarKit(kit('5','')).status,'sem-fases');
 assert.equal(P.avaliarKit(kit('5','Bifásico')).status,'sem-fases');
 assert.equal(P.avaliarKit(kit('5','Monofásico','Trifásico')).status,'sem-fases');
 assert.equal(P.avaliarKit(kit('5','Monofásico 127 V')).status,'tensao');
 assert.equal(P.avaliarKit(kit('2P5X2','Monofásico')).status,'multiplo');
 assert.equal(P.avaliarKit(kit('2P25','Monofásico','Microinversor')).status,'multiplo');
 assert.equal(P.avaliarKit({id:'WW-300',payload:{potenciaKwp:5}}).status,'sem-potencia');
});
test('ramais distintos e saída exige dimensionamento; módulo somente no catálogo',()=>{
 const html=fs.readFileSync('cliente-dev.html','utf8'),js=fs.readFileSync('cliente-dev.js','utf8'),eco=fs.readFileSync('economia-solar.html','utf8');
 assert.match(html,/padrao-entrada-enel-ce\.js/);assert.match(js,/WWSolarPadraoEntrada\.renderKit\(document,p,modalHost\)/);assert.doesNotMatch(eco,/eco-padrao-entrada|padrao-entrada-enel-ce\.js/);
 const doc={createElement:tag=>({tag,textContent:'',children:[],append(...nodes){this.children.push(...nodes);}})};
 const flatten=e=>[e.textContent,...e.children.flatMap(flatten)].join(' ');
 const a=flatten(P.renderKit(doc,kit('5','Monofásico'))),b=flatten(P.renderKit(doc,kit('40','Trifásico')));
 assert.doesNotMatch(a,/Ramal de entrada — fase/);assert.match(a,/Seção do ramal de entrada Definir em projeto/);
 assert.match(a,/Ramal de conexão — fase 6 mm²/);
 assert.match(a,/Ramal de conexão — neutro 6 mm²/);
 assert.match(b,/Ramal de conexão — fases 3 cabos de 16 mm²/);
 assert.match(b,/Ramal de entrada — fases 3 cabos de 16 mm²/);
 assert.match(b,/Ramal de entrada — neutro 16 mm²/);
 assert.match(b,/Simular cabo de saída do disjuntor — Cobre \(Cu\)/);assert.match(b,/ABNT NBR 5410:2004/);
 const c=flatten(P.renderKit(doc,kit('60','Trifásico')));
 assert.match(c,/Ramal de conexão — fases 3 cabos de 35 mm²/);
 assert.match(c,/Ramal de conexão — neutro 54,5 mm²/);
 assert.match(c,/Ramal de entrada — fases 3 cabos de 35 mm²/);
 assert.match(c,/Ramal de entrada — neutro 25 mm²/);
 assert.match(b,/Categoria de referência — Enel Ceará C5/);assert.match(b,/Materiais CA não inclusos/);
});

test('alimentador: 15 m, corrente da proteção, temperatura e queda resistiva',()=>{
 const a={fases:1,metros:15,disjuntor:32,temperatura:40,limite:2};
 const r=P.estimarSaida(a);assert.equal(r.sec,6);assert.ok(Math.abs(r.iz-35.67)<1e-8);assert.ok(Math.abs(r.mono-1.7454545454545454)<1e-8);
 assert.equal(P.estimarSaida({...a,metros:30}).sec,16);
 assert.equal(P.estimarSaida({...a,temperatura:50}).sec,10);
 assert.equal(P.estimarSaida({...a,limite:1}).sec,16);
 const t=P.estimarSaida({...a,fases:3,disjuntor:63});assert.equal(t.sec,25);assert.ok(t.tri<t.mono);
 assert.equal(P.estimarSaida({...a,metros:0}).status,'invalido');
 assert.equal(P.estimarSaida({...a,metros:100,disjuntor:100,limite:1}).status,'fora');
 assert.equal(P.estimarSaida({...a,fases:2}).status,'invalido');
});

test('Solplanet 17 kW e Auxsol 15 kW: identifica CA e quantidade pela composição real',()=>{
 const s={id:'SOLPLANET-17KW-19840',payload:{potenciaKwp:19.84,inversor:'Solplanet ASW 17 kW (LTG2 PRO), trifásico 380 V, 2 MPPT, AFCI',tipoRede:'Trifásica 380 V',componentesIncluidos:['32 × módulo RONMA SOLAR 620W','1 × inversor Solplanet ASW 17 kW (LTG2 PRO), trifásico 380 V']}};
 const a={id:'AUXSOL-15KW-16120',payload:{potenciaKwp:16.12,inversor:'Auxsol 15 kW (TL-G2), trifásico 380 V, 2 MPPT, AFCI',tipoRede:'Trifásica 380 V',componentesIncluidos:['26 × módulo RONMA SOLAR 620W','1 × inversor Auxsol 15 kW (TL-G2), trifásico 380 V']}};
 assert.equal(P.avaliarKit(s).ca,17);assert.equal(P.avaliarKit(s).categoria.categoria,'C2');
 assert.equal(P.avaliarKit(a).ca,15);assert.equal(P.avaliarKit(a).categoria.categoria,'C1');
 assert.equal(P.avaliarKit({...a,id:'AUXSOL-20KW-16120'}).status,'divergente');
 assert.equal(P.avaliarKit({...a,payload:{...a.payload,componentesIncluidos:[]}}).status,'sem-quantidade');
 assert.equal(P.avaliarKit({...a,payload:{...a.payload,componentesIncluidos:['2 × inversor Auxsol 15 kW']}}).status,'divergente');
 assert.equal(P.avaliarKit({...a,id:'KIT-CUSTOM'}).ca,15);
});

test('Rockcore e outros microinversores: quantidade real, não quantidade de MLPE',()=>{
 const micro=(id,inversor,componentesIncluidos)=>({id,payload:{inversor,tipoRede:'Monofásica 220 V',componentesIncluidos}});
 const one=micro('FOTUS-2400-ROCKCORE-2P5','Rockcore 2,5 kW (MI2S-2500Q), monofásico 220 V (2 MLPE)',['1 microinversor Rockcore 2,5 kW','1 kit de fixação para microinversor']);
 const two=micro('FOTUS-3600-ROCKCORE-2P5X2','2 × Rockcore 2,5 kW',['2 microinversor(es)']);
 assert.equal(P.avaliarKit(one).ca,2.5);assert.equal(P.avaliarKit(one).q,1);assert.equal(P.avaliarKit(one).categoria.categoria,'A1');
 assert.equal(P.avaliarKit(two).ca,5);assert.equal(P.avaliarKit(two).q,2);assert.equal(P.avaliarKit(two).categoria.categoria,'A2');
 assert.equal(P.avaliarKit({...two,payload:{...two.payload,componentesIncluidos:['1 microinversor']}}).status,'divergente');
 assert.equal(P.avaliarKit({...two,payload:{...two.payload,tipoRede:'Trifásica 380 V'}}).status,'multiplo');
 const doc={createElement:tag=>({tag,textContent:'',children:[],append(...nodes){this.children.push(...nodes);}})};
 const flat=e=>[e.textContent,...e.children.flatMap(flat)].join(' ');
 assert.match(flat(P.renderKit(doc,one)),/Simular cabo de saída do disjuntor — Cobre \(Cu\)/);
 assert.match(flat(P.renderKit(doc,two)),/mesma fase de 220 V/);
});

test('Fotus: lê potência nominal embutida no modelo GoodWe e não confunde kWp',()=>{
 const d=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));
 const gw=d.items.find(k=>k.payload.inversor.includes('GW5KW'));
 assert.ok(gw);
 const r=P.avaliarKit(gw);
 assert.equal(r.ca,5);
 assert.equal(r.fases,1);
 assert.equal(r.status,'referencia');
 assert.equal(r.categoria.categoria,'A2');
 assert.equal(gw.payload.potenciaKwp,3.72);
});

test('Fotus: confirma quantidade pela linha de composição com marca e potência coincidentes',()=>{
 const d=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));
 const one=d.items.find(k=>k.payload.inversor.startsWith('TSUNESS | 2.25KW'));
 const two=d.items.find(k=>P.avaliarKit(k).q===2);
 assert.equal(P.avaliarKit(one).status,'referencia');
 assert.equal(P.avaliarKit(one).q,1); // 4 MLPE não vira quantidade de microinversores.
 assert.equal(P.avaliarKit(two).q,2);
 assert.equal(P.avaliarKit(two).ca,4.5);
 assert.equal(P.avaliarKit(two).categoria.categoria,'A2');
});

test('contabiliza os 1.637 kits Fotus sem inferir potência ou quantidade ausentes',()=>{
 const d=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));
 assert.equal(d.items.length,1637);
 const counts={};
 for(const kit of d.items){const status=P.avaliarKit(kit).status;counts[status]=(counts[status]||0)+1;}
 assert.deepEqual(counts,{referencia:1509,insuficiente:128});
});

test('três trechos com responsabilidades e materiais separados em todas as categorias suportadas',()=>{
 const doc={createElement:tag=>({tag,textContent:'',children:[],append(...nodes){this.children.push(...nodes);}})};
 const flat=e=>[e.textContent,...e.children.flatMap(flat)].join(' ');
 for(const [ca,rede] of [[3,'Monofásica 220 V'],[5,'Monofásica 220 V'],[8,'Monofásica 220 V'],[15,'Trifásica 380 V'],[20,'Trifásica 380 V'],[25,'Trifásica 380 V'],[30,'Trifásica 380 V'],[40,'Trifásica 380 V'],[50,'Trifásica 380 V'],[60,'Trifásica 380 V']]){
  const h=flat(P.renderKit(doc,kit(String(ca),rede)));
  assert.match(h,/1\. Ramal de conexão — responsabilidade da Enel/);
  assert.match(h,/Material e tipo do cabo Definidos pela Enel/);
  assert.match(h,/sem distinção por material/);assert.match(h,/Cobre × alumínio — referência histórica/);
  assert.match(h,/2\. Padrão de entrada — responsabilidade do consumidor/);
  assert.match(h,/Cobre unipolar · PVC 70 °C · 450\/750 V/);
  assert.match(h,/3\. Alimentador após o disjuntor — consumidor/);
  assert.match(h,/Simular cabo de saída do disjuntor — Cobre \(Cu\)/);
 }
});

test('comparação histórica por tipo de fornecimento e disjuntor, sem inferir alumínio ausente',()=>{
 for(const [categoria,cu,al] of [['A1',4,6],['A2',6,10],['A3',6,10],['C1',4,6],['C2',6,10],['C3',6,10],['C4',16,null],['C5',16,null],['C6',35,null],['C7',35,null]]){
  const r=P.compararMateriais(categoria);assert.equal(r.cobre,cu);assert.equal(r.aluminio,al);
 }
 assert.equal(P.compararMateriais('B1'),null);
 const doc={createElement:tag=>({tag,textContent:'',children:[],append(...nodes){this.children.push(...nodes);}})};
 const flat=e=>[e.textContent,...e.children.flatMap(flat)].join(' ');
 const h=flat(P.renderKit(doc,kit('3','Monofásica 220 V')));
 assert.match(h,/Ramal de conexão — fase 6 mm²/);
 assert.match(h,/Cobre 4 mm²\s+Alumínio 6 mm²/);
 assert.match(h,/Norma substituída/);
 assert.match(flat(P.renderKit(doc,kit('40','Trifásica 380 V'))),/Alumínio Não indicado na tabela anterior/);
});

test('um modal por kit: abertura direta, troca de tela, edição de distância e fechamento',()=>{
 const doc={createElement:tag=>({tag,textContent:'',children:[],attrs:{},events:{},hidden:false,open:false,append(...nodes){this.children.push(...nodes);},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this.events[k]=fn;},focus(){this.focused=true;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();}})};
 const root=P.renderKit(doc,kit('3','Monofásica 220 V'));
 const all=e=>[e,...e.children.flatMap(all)],nodes=all(root);
 const ds=nodes.filter(e=>e.tag==='dialog');assert.equal(ds.length,1);
 const d=ds[0],rda=root.children[0],cabo=root.children[1],body=nodes.find(e=>e.className==='ww-kit-pe-modal-body'),title=nodes.find(e=>e.tag==='h2');
 assert.equal(d.open,false);assert.equal(root.children.length,3);assert.equal(rda.type,'button');assert.equal(cabo.type,'button');
 rda.events.click();assert.equal(d.open,true);assert.equal(body.children[0].hidden,false);assert.equal(body.children[1].hidden,true);
 const go=all(body.children[0]).find(e=>e.tag==='button');go.events.click();assert.equal(d.open,true);assert.equal(body.children[0].hidden,true);assert.equal(body.children[1].hidden,false);assert.match(title.textContent,/Cobre/);
 const dist=nodes.find(e=>e.tag==='input'),result=nodes.find(e=>e.className==='ww-kit-cabo-result');dist.value='30';dist.events.input();assert.match(result.textContent,/10 mm²/);
 body.children[1].children[0].events.click();assert.equal(body.children[0].hidden,false);assert.equal(body.children[1].hidden,true);
 nodes.find(e=>e.className==='ww-kit-pe-close').events.click();assert.equal(d.open,false);assert.equal(rda.focused,true);
 cabo.events.click();assert.equal(d.open,true);assert.equal(body.children[1].hidden,false);assert.equal(dist.value,'30');d.close();assert.equal(cabo.focused,true);
 const unsupported=P.renderKit(doc,kit('5',''));assert.equal(unsupported.children.length,2);
});

test('modal principal: as três telas compartilham uma janela, sem duplicar a configuração',()=>{
 const doc={createElement:tag=>({tag,textContent:'',children:[],attrs:{},events:{},hidden:false,open:false,append(...nodes){this.children.push(...nodes);},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this.events[k]=fn;},focus(){this.focused=true;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();}})};
 const dialog=doc.createElement('dialog'),header=doc.createElement('div'),title=doc.createElement('h2'),close=doc.createElement('button'),context=doc.createElement('p'),body=doc.createElement('div'),overview=doc.createElement('div');
 header.append(title,close);body.append(overview);dialog.append(header,context,body);
 const host={dialog,header,title,close,context,body,overview,overviewTitle:'Detalhes do kit'};
 const root=P.renderKit(doc,kit('3','Monofásica 220 V'),host);overview.append(root);
 const all=e=>[e,...e.children.flatMap(all)],nodes=all(dialog);
 assert.equal(nodes.filter(e=>e.tag==='dialog').length,1);
 assert.equal(root.children.length,2);host.reset();dialog.showModal();assert.equal(overview.hidden,false);
 root.children[0].events.click();assert.equal(dialog.open,true);assert.equal(overview.hidden,true);assert.equal(body.children[1].hidden,false);
 const rdaBack=body.children[1].children[0];assert.match(rdaBack.textContent,/Voltar aos detalhes/);rdaBack.events.click();assert.equal(overview.hidden,false);
 root.children[1].events.click();assert.equal(body.children[2].hidden,false);assert.equal(body.children[1].hidden,true);
 const dist=nodes.find(e=>e.tag==='input'),result=nodes.find(e=>e.className==='ww-kit-cabo-result');dist.value='30';dist.events.input();assert.match(result.textContent,/10 mm²/);
 body.children[2].children[1].events.click();assert.equal(overview.hidden,false);
 root.children[1].events.click();assert.equal(dist.value,'30');host.reset();assert.equal(title.textContent,'Detalhes do kit');assert.equal(body.children[2].hidden,true);
});

test('navegação no cabeçalho: volta ao caminho de origem e preserva classe do modal principal',()=>{
 const make=tag=>({tag,textContent:'',children:[],attrs:{},events:{},hidden:false,open:false,append(...nodes){this.children.push(...nodes);},prepend(...nodes){this.children.unshift(...nodes);},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this.events[k]=fn;},focus(){this.focused=true;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();}});
 const doc={createElement:make,createElementNS:(ns,tag)=>make(tag)};
 const dialog=make('dialog'),header=make('div'),title=make('h2'),close=make('button'),context=make('p'),body=make('div'),overview=make('div');dialog.className='ww-kit-pe-dialog ww-kit-detail-dialog';
 header.append(title,close);body.append(overview);dialog.append(header,context,body);
 const host={dialog,header,title,close,context,body,overview,overviewTitle:'Detalhes do kit'};
 const root=P.renderKit(doc,kit('3','Monofásica 220 V'),host);overview.append(root);
 const back=header.children.find(e=>e.className==='ww-kit-pe-header-back');
 assert.equal(dialog.className,'ww-kit-pe-dialog ww-kit-detail-dialog');
 assert.equal(back.attrs['aria-label'],'Voltar');assert.equal(back.children[0].tag,'svg');assert.equal(back.children[0].attrs['aria-hidden'],'true');
 assert.equal(root.children[0].children[0].tag,'svg');assert.equal(root.children[1].children[0].tag,'svg');
 host.reset();dialog.showModal();root.children[0].events.click();back.events.click();assert.equal(overview.hidden,false);
 root.children[1].events.click();back.events.click();assert.equal(overview.hidden,false);
 root.children[0].events.click();const all=e=>[e,...e.children.flatMap(all)];const go=all(body.children[1]).find(e=>e.tag==='button'&&e.textContent.startsWith('Simular cabo'));go.events.click();back.events.click();assert.equal(body.children[1].hidden,false);back.events.click();assert.equal(overview.hidden,false);back.events.click();assert.equal(dialog.open,false);
});

test('referência de entrada para dois inversores trifásicos iguais usa a CA total',()=>{
 const kits=[['Solplanet','ASW30K-LT-G3'],['Sungrow','SG30CX-P2'],['Auxsol','ASN-30TL-G2']].map(([brand,model])=>{
  const inv=brand+' | '+model+' | 2 × 30 kW | Trifásico 380 V';
  return {id:'WW-SE-00000000000000',payload:{inversor:inv,tipoRede:'Trifásico 380 V',componentesIncluidos:['2 × '+inv]}};
 });
 assert.equal(kits.length,3);
 const doc={createElement:tag=>({tag,textContent:'',children:[],append(...nodes){this.children.push(...nodes);}})};
 const flat=e=>[e.textContent,...e.children.flatMap(flat)].join(' ');
 for(const k of kits){
  const r=P.avaliarKit(k);assert.equal(r.status,'referencia');assert.equal(r.ca,60);assert.equal(r.q,2);assert.equal(r.categoria.categoria,'C7');
  assert.ok(Math.abs(r.corrente-60000/(Math.sqrt(3)*380))<1e-9);
  const html=flat(P.renderKit(doc,k));assert.match(html,/Referência de conexão elétrica — RDA/);assert.match(html,/Simular cabo de saída do disjuntor/);assert.match(html,/60 kW \(2 inversores de 30 kW\)/);assert.match(html,/fases equilibradas/);
 }
 const incompatible=structuredClone(kits[0]);incompatible.payload.tipoRede='Trifásico 440 V';assert.equal(P.avaliarKit(incompatible).status,'tensao');
 const above=structuredClone(kits[0]);above.payload.inversor=above.payload.inversor.replace('30 kW','40 kW');above.payload.componentesIncluidos=above.payload.componentesIncluidos.map(x=>x.includes(' | ')?x.replace('30 kW','40 kW'):x);assert.equal(P.avaliarKit(above).status,'insuficiente');
});

test('quatro kits Fotus de solo mantêm referências e usam 127 módulos',()=>{
 const C=require('../cliente-core.js');
 const d=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));
 const expected={
  'FOTUS-7812-AUXSOL-30X2':[140977.33,'WW-002335'],
  'FOTUS-7812-SOLPLANET-60':[143444.86,'WW-002336'],
  'FOTUS-7812-GOODWE-30X2':[144021.45,'WW-002337'],
  'FOTUS-7812-SUNGROW-30X2':[146494.55,'WW-002338']
 };
 for(const [id,[price,code]] of Object.entries(expected)){
  const k=d.items.find(p=>p.id===id);assert.ok(k);assert.equal(k.price,price);
  assert.equal(C.publicKitCode(id),code);assert.match(k.title,/78,74 kWp/);
  assert.equal(k.payload.placas,127);assert.equal(k.payload.potenciaKwp,78.74);
  assert.equal(k.payload.geracaoMensalKwh,10791);
  assert.ok(k.payload.componentesIncluidos.some(x=>x.startsWith('127 × SOLAR N PLUS')));
  assert.ok(k.payload.componentesIncluidos.includes('16 × KIT ESTRUTURA SOLO | PRATYC | 8 MÓDULOS'));
  assert.equal(P.avaliarKit(k).ca,60);assert.equal(P.avaliarKit(k).status,'referencia');
 }
});
