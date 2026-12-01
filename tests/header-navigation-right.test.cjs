'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
test('navegação do cliente e botão de sair acompanham carrinho na borda direita',()=>{
 const css=read('cliente-dev.css');
 assert.match(css,/@media\(min-width:931px\)/);
 assert.match(css,/\.header #client-nav:not\(\[hidden\]\)\{margin-left:auto/);
 assert.match(css,/\.header #client-cart-top\{margin-left:clamp\(/);
 assert.match(css,/\.header \.client-header-actions\{gap:/);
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
 assert.match(html,/cliente-dev\.css\?v=20261201-kit-rda-modal-v9/);
 assert.match(html,/cliente-dev\.js\?v=20261201-geracao-dinamica-v1/);
});

test('CTA principal Simular meu sistema usa texto escuro igual a Explorar opções',()=>{
 const html=read('cliente-dev.html');
 const palette=read('palette-wwsolar.css');
 assert.match(html,/class="button button-accent" href="#simulador">Simular meu sistema/);
 assert.match(html,/palette-wwsolar\.css\?v=20261117-cta-escuro-v2/);
 assert.match(palette,/\.hero-actions a\.button-accent,\.hero-actions a\.button-accent:hover\{color:#191919\}/);
 assert.match(palette,/\.button-accent,\.client-product \.button-accent\{background:#FA4100;color:#191919\}/);
});
test('aviso sobre geração apresenta só as variações de localidade, instalação e clima',()=>{
 const html=read('cliente-dev.html');
 const info=html.match(/<div class="sim-info">([\s\S]*?)<\/div>/)?.[1];
 assert.ok(info);
 assert.match(info,/A geração real varia com a localidade, as condições de instalação e as condições climáticas mês a mês\./);
 assert.doesNotMatch(info,/kWp|128|kWh\/kWp|consumo e energia compensada|Estimativa mensal/);
 assert.match(read('cliente-dev.js'),/128/); // cálculo preservado
});
