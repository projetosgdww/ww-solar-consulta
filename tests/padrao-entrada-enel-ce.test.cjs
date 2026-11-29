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
 assert.match(html,/padrao-entrada-enel-ce\.js/);assert.match(js,/WWSolarPadraoEntrada\.renderKit\(document,p\)/);assert.doesNotMatch(eco,/eco-padrao-entrada|padrao-entrada-enel-ce\.js/);
 const doc={createElement:tag=>({tag,textContent:'',children:[],append(...nodes){this.children.push(...nodes);}})};
 const flatten=e=>[e.textContent,...e.children.flatMap(flatten)].join(' ');
 const a=flatten(P.renderKit(doc,kit('5','Monofásico'))),b=flatten(P.renderKit(doc,kit('40','Trifásico')));
 assert.match(a,/Cabo do ramal de entrada \(fase e neutro\) Seção não indicada/);
 assert.match(b,/Cabo do ramal de entrada \(fase e neutro\) 16 \(16\) mm²/);
 assert.match(b,/Cabo de saída do disjuntor A dimensionar conforme NBR 5410/);
 assert.match(b,/Categoria de referência — Enel Ceará C5/);assert.match(b,/Materiais CA não inclusos/);
});
