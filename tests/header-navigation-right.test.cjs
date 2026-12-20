'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
test('cabeçalho público tem menu central, seção ativa e carrinho horizontal',()=>{
 const css=read('cliente-dev.css');
 assert.match(css,/@media\(min-width:1101px\)/);
 assert.match(css,/\.header:has\(#client-nav\.audit-nav\) #client-nav\.audit-nav:not\(\[hidden\]\)\s*\{[\s\S]*?justify-content:center/);
 assert.match(css,/\.header:has\(#client-nav\.audit-nav\) #client-nav\.audit-nav a\[aria-current="page"\]/);
 assert.match(css,/\.header:has\(#client-nav\.audit-nav\) \.client-cart-top-info\s*\{\s*display:flex/);
 assert.match(css,/@media\(max-width:1100px\)/);
 for(const file of ['cliente-dev.html','economia-solar.html','auditoria-fatura.html']){
   const nav=read(file).match(/<nav class="nav audit-nav" id="client-nav"[\s\S]*?<\/nav>/)[0];
   assert.deepEqual([...nav.matchAll(/<a [^>]+>([^<]+)<\/a>/g)].map(m=>m[1]),file==='auditoria-fatura.html'?['Simular','Ver kits','Economia Solar','Projetos','Consumo']:['Simular','Artigos','Ver kits','Economia Solar','Projetos','Consumo']);
 }
 for(const file of ['economia-solar.html','auditoria-fatura.html']){
   assert.match(read(file),/id="client-mobile-nav-trigger"/);
   assert.match(read(file),/public-header-nav\.js/);
 }
 assert.match(read('public-header-nav.js'),/query=window\.matchMedia\('\(max-width: 1100px\)'\)/);
 assert.match(read('cliente-dev.js'),/matchMedia\?\.\('\(max-width: 1100px\)'\)/);
});
test('painel admin usa navegação à direita com novo CSS',()=>{
 const css=read('cliente-dev.css');
 const admin=read('admin-dev.html');
 assert.match(css,/\.header \.header-inner>\.nav:not\(#client-nav\)\{margin-left:auto\}/);
 assert.match(admin,/cliente-dev\.css\?v=20261115-nav-right-v2/);
 assert.match(admin,/>Voltar ao catálogo</);
});
test('cliente conserva links e botão Sair, sem alterar fluxo comercial',()=>{
 const html=read('cliente-dev.html');
 for(const id of ['client-nav-simulate','client-kits-link','client-projects-link','client-logout','client-cart-top']){
   assert.ok(html.includes('id="'+id+'"'),id);
 }
 assert.match(html,/cliente-dev\.css\?v=20261217-ux-v1/);
 assert.match(html,/cliente-dev\.js\?v=20261217-ux-v1/);
});

test('CTA principal Simular meu sistema usa texto escuro igual a Explorar opções',()=>{
 const html=read('cliente-dev.html');
 const palette=read('palette-wwsolar.css');
 assert.match(html,/class="button button-accent" href="#catalogo">Encontrar um kit/);
 assert.match(html,/palette-wwsolar\.css\?v=20261217-ux-v1/);
 assert.match(palette,/\.hero-actions a\.button-accent,\.hero-actions a\.button-accent:hover\{color:#191919\}/);
 assert.match(palette,/\.button-accent,\.client-product \.button-accent\{background:#FA4100;color:#191919\}/);
});
test('aviso sobre geração apresenta só as variações de localidade, instalação e clima',()=>{
 const html=read('cliente-dev.html');
 const info=html.match(/<div class="client-finder catalog-filter-panel"[\s\S]*?<small[^>]*id="client-finder-help"[^>]*>([\s\S]*?)<\/small>/)?.[1];
 assert.ok(info);
 assert.match(info,/próximo kit que alcance ou supere a geração informada/);
 assert.doesNotMatch(info,/kWp|128|kWh\/kWp|consumo e energia compensada|Estimativa mensal/);
 assert.match(read('cliente-dev.js'),/128/); // cálculo preservado
});
