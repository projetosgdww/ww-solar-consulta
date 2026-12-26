'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('cliente-dev.html','utf8');
const js=fs.readFileSync('cliente-dev.js','utf8');
const css=fs.readFileSync('cliente-dev.css','utf8');
const palette=fs.readFileSync('palette-wwsolar.css','utf8');

test('navegação compacta preserva destinos e estados acessíveis em mobile',()=>{
 assert.match(html,/id="client-mobile-nav-trigger"[^>]*aria-expanded="false"[^>]*aria-controls="client-nav"/);
 for(const id of ['client-nav-simulate','client-kits-link','client-projects-link','client-consumo-link'])
   assert.ok(html.includes(`id="${id}"`),id);
 assert.match(css,/@media\(max-width:700px\)[\s\S]*?client-mobile-nav-trigger[\s\S]*?min-height:44px/);
 assert.match(css,/\.ww-mobile-nav-open:not\(\[hidden\]\)/);
 assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(js,/function setMobileNavigation\(open,returnFocus=false\)/);
 assert.match(js,/aria-expanded',String\(expanded\)/);
 assert.match(js,/if\(event\.target\?\.closest\?\.\('a'\)\)setMobileNavigation\(false\)/);
 assert.match(js,/if\(ev\.key==='Escape'&&primaryNav\.classList\.contains\('ww-mobile-nav-open'\)\)/);
 assert.match(js,/if\(!primaryNav\.contains\(event\.target\)&&!mobileNavToggle\.contains\(event\.target\)\)/);
});

test('vitrine precede o simulador secundário sem mudar a seção de projetos',()=>{
 const hero=html.indexOf('<section class="hero">');
 const catalog=html.indexOf('<section class="catalogue-section"');
 const consumption=html.indexOf('id="consumo"');
 const projects=html.indexOf('class="main-section shell client-projects"');
 assert.ok(hero<catalog&&catalog<consumption&&consumption<projects);
});

test('cronômetro só é exibido quando há cotação ativa',()=>{
 const update=js.slice(js.indexOf('function updateClock(){'),js.indexOf('function',js.indexOf('function updateClock(){')+16));
 assert.match(update,/const hasActiveQuote=S\.lines\.length>0&&Boolean\(S\.cartUpdatedAt\)/);
 assert.match(update,/\$\('client-top-clock'\)\.hidden=!hasActiveQuote/);
 assert.match(update,/\$\('client-drawer-timer'\)\.parentElement\.hidden=!hasActiveQuote/);
 assert.match(css,/\.client-cart-top-info #client-top-clock\[hidden\],\.client-drawer-clock\[hidden\]/);
});

test('foco da vitrine tem contraste e geração distingue referência de média técnica',()=>{
 assert.match(css,/#catalogo \.client-finder \.target-input-wrap:focus-within\{outline:3px solid #c33700/);
 assert.match(css,/\.header #client-nav\.audit-nav a:focus-visible\{outline:3px solid #ffcd4d/);
 assert.match(palette,/\.client-cart-trigger:focus-visible\{outline:3px solid #ffcd4d/);
 assert.match(palette,/\.button:focus-visible\{outline:3px solid #c33700/);
 assert.match(js,/label:'MÉDIA TÉCNICA'/);
 assert.match(js,/Geração estimada para comparação:/);
});

test('banner fotográfico mantém texto HTML, ações e condições comerciais',()=>{
 const hero=html.match(/<section class="hero">[\s\S]*?<\/section>/)?.[0];
 assert.ok(hero);
 assert.match(hero,/<h1>Seu próximo sistema solar começa <em>aqui\.<\/em><\/h1>/);
 assert.match(hero,/href="#catalogo">Encontrar um kit/);
 assert.match(hero,/href="#catalogo">Ver catálogo/);
 assert.ok(!hero.includes('Sem instalação'));
 for(const condition of ['Preços no catálogo','Atendimento direto'])
   assert.ok(hero.includes(condition));
 assert.doesNotMatch(hero,/class="(?:panel-array|floating-note|sun-disc)/);
 assert.match(css,/url\("\.\/hero-solar-ww\.webp"\)/);
 assert.match(css,/@media\(max-width:850px\)/);
 const asset=fs.readFileSync('hero-solar-ww.webp');
 assert.equal(asset.toString('ascii',0,4),'RIFF');
 assert.equal(asset.toString('ascii',8,12),'WEBP');
 assert.ok(asset.length<300000,'a fotografia otimizada deve ser leve');
});


test('cards exibem geração, média técnica, composição identificada, preço e detalhes sem truncar valores',()=>{
 const card=js.slice(js.indexOf('const cardTitle='),js.indexOf('grid.append(card);'));
 assert.match(card,/el\('span','Geração estimada:','ww-kit-generation-label'\)/);
 assert.match(card,/el\('strong',number\(advertised\)\+' kWh\/mês','ww-kit-generation-value'\)/);
 assert.match(card,/label:'MÓDULOS',value:identity\.modules/);
 assert.match(card,/label:'MÉDIA TÉCNICA',value:new Intl\.NumberFormat/);
 assert.match(card,/Inversor: '\+identity\.inverter/);
 assert.match(card,/Estrutura: '\+identity\.structure/);
 assert.match(card,/euro\(p\.price\)\.replace/);
 assert.match(card,/C\.freightOnRequest\(p\)\?'Frete sob consulta':'Frete grátis'/);
 assert.match(card,/kitDialog\.showModal\(\)/);
 assert.match(card,/Instalação não inclusa\. '\+freightLabel/);
 assert.match(card,/Valor do kit/);
 assert.match(card,/Valor com projeto elétrico de homologação/);
 assert.match(css,/\.ww-kit-generation-value\s*\{[\s\S]*?font-variant-numeric:tabular-nums/);
 assert.match(css,/\.ww-kit-card-v2\.ww-kit-simplified-card \.ww-kit-commercial\s*\{\s*margin-top:auto/);
 assert.match(css,/\.ww-kit-card-v2\.ww-kit-simplified-card \.ww-kit-cta\s*\{[\s\S]*?min-height:48px/);
 assert.ok(card.indexOf('card.append(stats)')<card.indexOf('card.append(identityBlock)'));
});


test('janela de detalhes mantém identidade, preço e conteúdo técnico na mesma janela',()=>{
 const modal=js.slice(js.indexOf('const detailPanel=el('),js.indexOf('const commercial=el('));
 assert.match(modal,/el\('strong',cardTitle,'ww-kit-modal-product'\)/);
 assert.match(modal,/el\('span','SKU: '\+displaySku\(p\.id\),'ww-kit-modal-sku'\)/);
 assert.match(modal,/el\('strong',euro\(p\.price\),'ww-kit-modal-price-value'\)/);
 assert.match(modal,/kitDialog\.append\(modalHeader,modalContext,modalBody\)/);
 assert.match(modal,/WWSolarPadraoEntrada\.renderKit\(document,p,modalHost\)/);
 assert.match(modal,/for\(const description of x\.componentesIncluidos\)/);
 assert.match(modal,/componentsList\.append\(el\('li',description\)\)/);
 assert.match(modal,/C\.estimatedArea\(x\.placas\)/);
 assert.match(css,/\.ww-kit-detail-dialog\s*\{\s*width:min\(860px,calc\(100% - 32px\)\)/);
 assert.match(css,/\.ww-kit-detail-dialog \.ww-kit-pe-modal-body\s*\{[^}]*overflow:auto/);
 assert.match(css,/@media\(max-width:600px\)\s*\{[\s\S]*?\.ww-kit-detail-dialog \.ww-kit-detail-specs>div\s*\{grid-template-columns:minmax\(0,1fr\)/);
});


test('acabamento integral mantém ids e escopo visual do carrinho, projetos, consumo e ferramentas',()=>{
 for(const id of ['client-drawer-lines','client-drawer-checkout','client-drawer-refresh','client-drawer-clear','client-drawer-timer','ww-consumo-form','client-projects-grid','informacoes'])
   assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(css,/#client-cart-drawer \.client-drawer-items\s*\{[^}]*overflow-y:auto/);
 assert.match(css,/#client-cart-drawer \.client-drawer-bottom\s*\{[^}]*max-height:52dvh/);
 assert.match(css,/#client-cart-drawer #client-drawer-checkout\s*\{[^}]*min-height:48px/);
 assert.match(css,/#client-app #consumo \.ww-consumo-field :is\(input,select\)/);
 assert.match(css,/#client-app #projetos \.client-projects-grid>\.ww-project-tier-v2/);
 assert.match(css,/#client-app #informacoes \.contact-block/);
 const eco=fs.readFileSync('economia-solar.html','utf8'),audit=fs.readFileSync('auditoria.css','utf8'),legal=fs.readFileSync('legal.css','utf8');
 assert.match(eco,/\.eco \.dash-kpi\.dash-primary\s*\{[^}]*border-left:4px solid #81F002/);
 assert.match(audit,/\.audit-page #submit\s*\{[^}]*min-height:48px/);
 assert.match(legal,/\.document h1\s*\{border-left:5px solid #81F002/);
});


test('catálogo oferece WhatsApp flutuante sem alterar a cotação',()=>{
 const hero=html.match(/<section class="hero">[\s\S]*?<\/section>/)?.[0];
 assert.ok(hero && !hero.includes('client-hero-whatsapp'));
 assert.match(js,/link\.className = 'catalog-whatsapp'/);
 assert.match(js,/https:\/\/wa\.me\/5585992723637\?text=/);
 assert.match(js,/Olá! Vim pelo catálogo da WW Solar e gostaria de saber mais sobre os kits fotovoltaicos\./);
 assert.match(js,/link\.setAttribute\('aria-label', 'Fale pelo WhatsApp'\)/);
 assert.match(css,/\.catalog-whatsapp:focus-visible/);
 assert.match(css,/body:has\(\.catalog-back-to-top:not\(\[hidden\]\)\) \.catalog-whatsapp/);
 assert.match(css,/html\.ww-bottom-nav-ready \.catalog-whatsapp/);
 assert.ok(html.includes('id="client-drawer-checkout"'));
});
