'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../economia-grupo-a-core.js'),F=require('../economia-grupo-a-financeiro.js'),R=require('../economia-grupo-a-regulatorio.js'),S=require('../economia-grupo-a-estudo.js'),G=require('../economia-grupo-a-graficos.js');
const ref=require('../dados/economia-grupo-a-enel-ce-2026-08-26-referencia.json'),tab=require('../dados/economia-grupo-a-enel-ce-2026-08-26-scee-estudo.json');
const na='Não se aplica';
function fixture({modalidade='verde',regime='GD II',geracao=16000,investimento=300000,outrosAntes=0,outrosDepois=0,inj=100,medida=80}={}){
 const d=modalidade==='verde'?{unica:{contratada:100,medida:100}}:{ponta:{contratada:100,medida:100},fora:{contratada:100,medida:100}};
 const x=S.simular({escopoConfirmado:true,perfil:{distribuidoraCNPJ:'07047251000170',classe:na,subclasse:na,detalhe:na,subgrupo:'A4',modalidade,regime,data:'2026-11-29'},enquadramento:{potenciaCA:100,geracao:'local',art26:regime==='GD I'?'confirmado':'nao',mercado:'cativo',fonte:'fv-nao-despachavel',bOptante:false},financeiro:{ponta:{consumo:1000,geracao:0,direto:0},fora:{consumo:12000,geracao,direto:Math.min(12000,geracao/2)},demandaAntes:d,demandaDepois:d,injecao:{contratada:inj,medida},outrosAntes,outrosDepois,investimento}},ref,tab,C,F,R);
 return {x,d:G.dados(x,{cc:125,investimento,outrosAntes,outrosDepois})};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
test('composição concilia TE, TUSD, demanda e economia sem dupla contagem',()=>{
 const {x,d}=fixture();
 near(d.before[0],2856.05);near(d.before[1],2619.79);near(d.after[0],0);near(d.after[1],497.176288);near(d.after[2],2082);
 near(d.savings[0],2856.05);near(d.savings[1],2122.613712);near(d.savings.reduce((s,v)=>s+v,0),x.economia);
 near(d.reducao,100*x.economia/x.antes);near(d.custoKWp,2400);assert.match(G.render(d),/ga-donut/);
});
test('Azul, outros custos, demanda de injeção e ultrapassagem conciliados',()=>{
 const {x,d}=fixture({modalidade:'azul',outrosAntes:12,outrosDepois:42,inj:150,medida:160});
 near(d.after[2],6247);near(d.after[3],x.injecao.total);near(d.after[4],42);near(d.before[4],12);
 near(d.savings.reduce((s,v)=>s+v,0),x.economia);
 assert.match(G.render(d),/Barras assinadas/);
});
test('projeção 10, 15 e 25 anos usa precisão integral e marca cruzamento real',()=>{
 const {d}=fixture();
 for(const n of [10,15,25]){const p=G.projecao(d,n);near(p.fim,d.anual*n-300000);near(p.cruzamento,300000/d.anual);}
 assert.match(G.payback(d,25),/1\.193\.599,11/);assert.match(G.payback(d,10),/297\.439,65/);
 const high=fixture({investimento:2000000}).d;assert.equal(G.projecao(high,10).cruzamento,null);assert.match(G.payback(high,10),/fora do horizonte/);
});
test('economia não positiva, investimento zero e balanço sem geração não quebram gráficos',()=>{
 const neg=fixture({geracao:0,outrosDepois:1000}).d;
 assert.ok(neg.economia<0);assert.equal(G.projecao(neg,10).retorno,null);assert.match(G.render(neg),/Sem retorno/);assert.match(G.render(neg),/Barras assinadas/);
 const zero=fixture({investimento:0}).d;assert.equal(G.projecao(zero,10).cruzamento,0);assert.doesNotMatch(G.render(zero),/NaN|Infinity/);
 const flat=fixture({geracao:0,investimento:0}).d;assert.doesNotMatch(G.render(flat),/NaN|Infinity/);
});
test('alteração dos parâmetros modifica os gráficos, com GD I e saldo zero',()=>{
 const a=fixture().d,b=fixture({regime:'GD I',geracao:13720}).d;
 near(b.balanco.fora.saldo,0);assert.notEqual(G.render(a),G.render(b));assert.match(G.render(b),/Balanço energético — Ponta/);assert.doesNotMatch(G.render(b),/https?:\/\//);
});

test('todos os gráficos usam dicas próprias e payback possui pontos anuais',()=>{
 const {d}=fixture(),html=G.render(d);
 assert.doesNotMatch(html,/<title>|\stitle="/);
 assert.match(html,/data-ga-tip="TE total: R\$/);
 assert.match(html,/data-ga-tip="Autoconsumo: /);
 assert.match(html,/data-ga-tip="Créditos de outro posto: /);
 assert.match(html,/data-ga-tip="Ano 10 · Saldo acumulado: /);
 assert.match(html,/data-ga-tip="Payback: /);
 assert.match(html,/role="tooltip" hidden/);
 assert.match(G.render(fixture({outrosDepois:1000}).d),/data-ga-tip="Outros custos: /);
});
test('dica aparece sincronamente ao entrar com mouse, acompanha cursor, toque e teclado',()=>{
 const events={},outer={},tip={hidden:true,style:{},offsetWidth:150,offsetHeight:40};
 const root={hidden:false,querySelector:()=>tip,addEventListener:(k,fn)=>events[k]=fn,contains:e=>e===mark};
 const mark={closest:()=>mark,getAttribute:()=> 'TE total: R$ 2.856,05',contains:()=>false,getBoundingClientRect:()=>({left:200,top:90,width:50})};
 const hide=G.bindTooltips(root,{innerWidth:300,innerHeight:200,document:{addEventListener:(k,fn)=>outer[k]=fn},addEventListener:(k,fn)=>outer[k]=fn});
 events.pointerover({target:mark,type:'pointerover',clientX:290,clientY:100});assert.equal(tip.hidden,false);assert.equal(tip.textContent,'TE total: R$ 2.856,05');assert.equal(tip.style.left,'142px');
 events.pointermove({target:mark,type:'pointermove',clientX:50,clientY:90});assert.equal(tip.style.left,'60px');
 events.pointerout({target:mark,relatedTarget:null});assert.equal(tip.hidden,true);
 events.focusin({target:mark,type:'focusin'});assert.equal(tip.hidden,false);
 events.keydown({key:'Escape'});assert.equal(tip.hidden,true);
 events.click({target:mark,type:'click',clientX:20,clientY:20,detail:1});assert.equal(tip.hidden,false);
 outer.pointerdown({target:{}});assert.equal(tip.hidden,true);
 events.pointerover({target:mark,type:'pointerover',clientX:20,clientY:20});hide();assert.equal(tip.hidden,true);
});
