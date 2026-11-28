'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const html=read('guia-solar.html'),css=read('guia-solar.css'),js=read('guia-solar.js');
test('Guia Solar reutiliza menu, visual e rota do Economia Solar',()=>{
 for(const path of ['cliente-dev.html','economia-solar.html','guia-solar.html']){
  const src=read(path);assert.match(src,/>Economia Solar<\/a><a href="\.\/guia-solar\.html"(?: aria-current="page")?>Guia Solar<\/a>/);
  assert.match(src,/href="\.\/guia-solar.css"/);
 }
 assert.match(html,/<h1>Do projeto à geração solar<\/h1>/);
 assert.match(html,/href="\.\/economia-solar\.html">Simular minha economia/);
 assert.match(html,/noindex,nofollow/);
 assert.match(html,/palette-wwsolar\.css/);
});
test('sete etapas expansíveis, primeira aberta, perguntas e avisos',()=>{
 const cards=[...html.matchAll(/<details class="guide-step" name="solar-stages"( open)?>([\s\S]*?)<\/details>/g)];
 assert.equal(cards.length,7);assert.equal(cards.filter(x=>x[1]).length,1);assert.ok(cards[0][1]);
 for(const card of cards)for(const label of ['O que acontece','Por que importa','O que perguntar ao instalador'])assert.ok(card[2].includes(label));
 assert.match(cards[0][2],/Como a sombra foi considerada na estimativa de geração\?/);
 assert.match(html,/estimativas orientativas, não faturamento real/);
 assert.equal((html.match(/type="checkbox"/g)||[]).length,3);
 assert.match(css,/@media\(max-width:760px\)\{[^\n]*grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/grid-template-columns:minmax\(0,1.6fr\) minmax\(0,1fr\)/);
});
test('checklist conta 0 a 3 e desmarca sem bloquear o simulador',()=>{
 const boxes=Array.from({length:3},()=>({checked:false,addEventListener(type,fn){assert.equal(type,'change');this.change=fn;}}));
 const output={},bar={},list={querySelectorAll(){return boxes;}};
 vm.runInNewContext(js,{document:{getElementById(id){return {'guide-checklist':list,'guide-progress-text':output,'guide-progress':bar}[id];}}});
 assert.equal(output.textContent,'0 de 3 itens preparados');assert.equal(bar.value,0);
 for(let i=0;i<3;i++){boxes[i].checked=true;boxes[i].change();assert.equal(bar.value,i+1);assert.equal(output.textContent,(i+1)+' de 3 itens preparados');}
 boxes[1].checked=false;boxes[1].change();assert.equal(bar.value,2);
 assert.doesNotMatch(js,/fetch\(|localStorage|sessionStorage|\.disabled\s*=/);
 assert.doesNotMatch(html.match(/<a class="button button-accent guide-cta"[^>]*>/)[0],/disabled/);
});

test('desktop apresenta sete cartões horizontais e respeita movimento reduzido',()=>{
 assert.match(html,/id="guide-desktop-tabs"[^>]*role="tablist"/);
 assert.match(html,/id="guide-desktop-panel"[^>]*role="tabpanel"/);
 assert.match(css,/grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/);
 assert.match(css,/\.guide-tab:hover\{transform:translateY\(-4px\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/guide-enhanced \.guide-timeline\{display:none\}/);
});
test('seleção por clique e teclado atualiza painel e preserva etapa no celular',()=>{
 const node=()=>({children:[],attrs:{},events:{},textContent:'',append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this.events[k]=fn},focus(){this.focused=true}});
 const labels=['Viabilidade','Dimensionamento','Equipamentos','Projeto','Instalação','Conexão','Testes'];
 const stages=labels.map((label,i)=>{const s=node();s.open=i===0;s.querySelector=sel=>sel.includes('summary')?{textContent:label}:{cloneNode(){return {textContent:'Conteúdo '+label}}};return s;});
 const tabs=node(),panel=node(),main=node();panel.id='guide-desktop-panel';main.querySelectorAll=()=>stages;main.classList={add(x){main.enhanced=x}};
 const media={matches:true,addEventListener(k,fn){this.change=fn}};
 const list={querySelectorAll(){return []}},output={},bar={};
 const ids={'guide-checklist':list,'guide-progress-text':output,'guide-progress':bar,'guide-desktop-tabs':tabs,'guide-desktop-panel':panel,conteudo:main};
 vm.runInNewContext(js,{document:{getElementById:id=>ids[id],createElement:node},window:{matchMedia:()=>media}});
 assert.equal(tabs.children.length,7);assert.equal(tabs.children[0].attrs['aria-selected'],'true');assert.equal(panel.children[0].textContent,labels[0]);
 tabs.children[4].events.click();assert.equal(panel.children[0].textContent,labels[4]);assert.equal(tabs.children[4].attrs['aria-selected'],'true');assert.equal(stages[4].open,true);
 tabs.children[4].events.keydown({key:'ArrowRight',preventDefault(){}});assert.equal(panel.children[0].textContent,labels[5]);assert.equal(tabs.children[5].focused,true);
 media.matches=false;media.change();assert.equal(stages[5].open,true);stages[5].open=false;stages[2].open=true;stages[2].events.toggle();
 media.matches=true;media.change();assert.equal(panel.children[0].textContent,labels[2]);assert.equal(tabs.children[2].attrs['aria-selected'],'true');
});
