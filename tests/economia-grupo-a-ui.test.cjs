'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../economia-grupo-a-core.js'),F=require('../economia-grupo-a-financeiro.js'),R=require('../economia-grupo-a-regulatorio.js'),S=require('../economia-grupo-a-estudo.js');
const G=require('../economia-grupo-a-graficos.js');
const ref=require('../dados/economia-grupo-a-enel-ce-2026-08-26-referencia.json'),tab=require('../dados/economia-grupo-a-enel-ce-2026-08-26-scee-estudo.json');
const html=fs.readFileSync('economia-grupo-a.html','utf8'),js=fs.readFileSync('economia-grupo-a-ui.js','utf8');
async function setup(mode='manual'){
 const els={};
 for(const match of html.matchAll(/<(input|select|fieldset|form|button|div|p)\b[^>]*\bid="([^"]+)"[^>]*>/g)){
  const tag=match[0],id=match[2];els[id]={value:tag.match(/\bvalue="([^"]*)"/)?.[1]||'',checked:/\schecked\b/.test(tag),events:{},options:[{},{}],addEventListener(k,fn){this.events[k]=fn;}};
 }
 Object.assign(els['ga-sub'],{value:'A4'});els['ga-flag'].value='auto';els['ga-mode'].value='verde';els['ga-regime'].value='GD II';els['ga-sizing'].value=mode==='default'?(html.match(/<option value="(auto|manual)" selected>/)||[])[1]:mode;
 if(mode==='manual')els['ga-ac'].value='100';
 els['ga-result'].querySelector=()=>null;
 vm.runInNewContext(js,{document:{getElementById:id=>els[id]},window:{WWSolarGrupoA:C,WWSolarGrupoAFinanceiro:F,WWSolarGrupoAReg:R,WWSolarGrupoAEstudo:S,WWSolarGrupoAGraficos:G},fetch:async url=>({ok:true,json:async()=>url.includes('scee')?tab:ref})});
 await new Promise(resolve=>setImmediate(resolve));
 const input=(id,value)=>{els[id].value=String(value);els['ga-form'].events.input();};
 const calculate=()=>{els['ga-confirm'].checked=true;els['ga-form'].events.submit({preventDefault(){}});assert.equal(els['ga-error'].textContent,'');return els['ga-result'].innerHTML;};
 return {els,input,calculate};
}
test('valores automáticos de referência preservam cenário de 100 kW e resultado original',async()=>{
 const {els,input,calculate}=await setup();
 assert.equal(els['ga-ratio'].value,'125');assert.equal(els['ga-prod'].value,'128');
 assert.match(els['ga-auto-preview'].textContent,/16[.\s]000 kWh/);
 assert.match(calculate(),/7\.557,84/);assert.match(els['ga-result'].innerHTML,/2\.579,18/);
 input('ga-ratio',123);assert.match(els['ga-auto-preview'].textContent,/15\.744 kWh/);assert.match(els['ga-auto-preview'].textContent,/7\.872 kWh/);
});
test('dimensionamento automático usa fator TE Energia e permite retorno manual',async()=>{
 const {els,input}=await setup();input('ga-sizing','auto');
 assert.equal(els['ga-ac'].readOnly,true);assert.equal(Number(els['ga-ac'].value),85.75);
 input('ga-cf',20000);assert.equal(Number(els['ga-ac'].value),135.75);
 input('ga-sizing','manual');assert.equal(els['ga-ac'].readOnly,false);
});
test('autoconsumo estimado limitado ao consumo e demanda depois acompanha antes',async()=>{
 const {els,input,calculate}=await setup();input('ga-direct-pct',100);assert.match(els['ga-auto-preview'].textContent,/12\.000 kWh \(limitado/);
 input('unica-contract-before',150);assert.equal(els['unica-contract-after'].value,'150');assert.equal(els['unica-contract-after'].readOnly,true);
 els['ga-same-demand'].checked=false;els['ga-same-demand'].events.change();input('unica-contract-after',120);input('unica-contract-before',160);
 assert.equal(els['unica-contract-after'].value,'120');assert.equal(els['unica-contract-after'].readOnly,false);calculate();
});
test('não dimensiona automaticamente com geração na ponta ou percentual inválido',async()=>{
 const {els,input}=await setup();input('ga-sizing','auto');input('ga-gp',1);assert.match(els['ga-auto-preview'].textContent,/somente fora ponta/);
 input('ga-sizing','manual');input('ga-direct-pct',101);assert.match(els['ga-auto-preview'].textContent,/percentual inválido/);
});

test('cada campo de dados possui orientação de preenchimento associada',()=>{
 const controls=[...html.matchAll(/<(?:input|select)\b[^>]*\bid="([^"]+)"[^>]*>/g)].filter(x=>x[1]!=='ga-confirm');
 assert.equal(controls.length,40);
 for(const [tag,id] of controls){
  assert.ok(tag.includes('aria-describedby="'+id+'-help"'),id);
  assert.ok(html.includes('id="'+id+'-help"'),id);
 }
 assert.match(html,/125 kWp ÷ 100 kW = 125%/);
 assert.match(html,/50% é apenas uma referência/);
});

test('dimensionamento automático é padrão e painel distingue geração necessária e simulada',async()=>{
 const {els,input,calculate}=await setup('default');
 assert.equal(els['ga-sizing'].value,'auto');assert.equal(els['ga-ac'].readOnly,true);assert.equal(Number(els['ga-ac'].value),85.75);
 const html=calculate();assert.match(html,/Geração mensal de referência/);assert.match(html,/13\.720,00 kWh/);assert.match(html,/1\.720,00 kWh/);
 input('ga-sizing','manual');input('ga-ac',100);
 const manual=calculate();assert.match(manual,/16\.000,00 kWh/);assert.match(manual,/13\.720,00 kWh/);
});
test('A4 Azul GD II: demanda independente por posto, compensação e resultado de referência',async()=>{
 const {els,input,calculate}=await setup('default');input('ga-mode','azul');els['ga-mode'].events.change();
 assert.equal(els['ga-demand-unica'].hidden,true);assert.equal(els['ga-demand-ponta'].hidden,false);assert.equal(els['ga-demand-fora'].hidden,false);
 const html=calculate();assert.match(html,/10\.712,58/);assert.match(html,/6\.247,00/);assert.match(html,/4\.465,58/);assert.match(html,/4\.165,00/);assert.match(html,/2\.082,00/);
 input('ponta-measured-before',110);assert.match(calculate(),/833,00/);
});

test('dashboard recebe resultados reais e troca horizonte sem recalcular fatura',async()=>{const {els,calculate}=await setup('default');const rendered=calculate();assert.match(rendered,/Fatura antes × depois/);assert.match(rendered,/Retorno do investimento/);assert.match(rendered,/297\.439,65/);const chart={};els['ga-result'].querySelector=id=>id==='#ga-payback-chart'?chart:null;els['ga-result'].events.change({target:{id:'ga-chart-horizon',value:'25'}});assert.match(chart.innerHTML,/25 anos/);assert.match(chart.innerHTML,/1\.193\.599,11/);assert.match(els['ga-result'].innerHTML,/7\.557,84/);});

test('bandeira de setembro é aplicada só aos kWh residuais, novembro permanece verde',async()=>{
 const {els,input,calculate}=await setup('default');assert.match(calculate(),/7\.557,84/);
 input('ga-date','2026-09-15');assert.match(els['ga-flag-status'].textContent,/Amarela/);const h=calculate();assert.match(h,/7\.802,89/);assert.match(h,/2\.579,18/);assert.match(h,/245,05/);
 input('ga-flag','vermelha2');assert.match(calculate(),/1\.024,01/);
});
test('modo proporcional pede o primeiro dia e exibe a divisão do ciclo no resultado',async()=>{
 const {els,input,calculate}=await setup('default');
 assert.equal(els['ga-cycle-start'].disabled,true);
 input('ga-date','2026-10-15');input('ga-flag','ciclo');
 assert.equal(els['ga-cycle-start'].required,true);
 assert.equal(els['ga-cycle-start'].max,'2026-10-15');
 assert.match(els['ga-flag-status'].textContent,/Informe o primeiro dia/);
 input('ga-cycle-start','2026-09-16');
 assert.match(calculate(),/Amarela: 15 dias · Verde: 15 dias/);
 assert.match(els['ga-result'].innerHTML,/122,53/);
 input('ga-flag','auto');
 assert.equal(els['ga-cycle-start-field'].hidden,true);
 assert.match(calculate(),/7\.557,84/);
});
test('tributos manuais entram uma única vez e alteram payback e gráfico',async()=>{
 const {els,input,calculate}=await setup('default');
 els['ga-tax-enabled'].checked=true;els['ga-form'].events.input();
 for(const k of ['icms','pis','cofins']){input('ga-tax-'+k+'-antes',100);input('ga-tax-'+k+'-depois',50);}
 const h=calculate();assert.match(h,/7\.857,84/);assert.match(h,/2\.729,18/);assert.match(h,/5\.128,66/);assert.match(h,/Tributos manuais/);
 els['ga-tax-enabled'].checked=false;els['ga-form'].events.input();assert.match(calculate(),/7\.557,84/);
});
test('GD I Verde e Azul, sem custo da energia compensada',async()=>{
 const {els,input,calculate}=await setup('default');input('ga-regime','GD I');assert.match(calculate(),/5\.475,84/);assert.match(els['ga-result'].innerHTML,/2\.082,00/);
 input('ga-mode','azul');els['ga-mode'].events.change();assert.match(calculate(),/6\.247,00/);assert.match(els['ga-result'].innerHTML,/4\.465,58/);
});
