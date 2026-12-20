'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('menu superior usa rotas reais, preserva Ver kits e marca',async()=>{
 const home=fs.readFileSync('cliente-dev.html','utf8'),eco=fs.readFileSync('economia-solar.html','utf8'),audit=fs.readFileSync('auditoria-fatura.html','utf8');
 const nav=h=>h.match(/<nav class="nav audit-nav" id="client-nav"[\s\S]*?<\/nav>/)[0];
 for(const h of [home,eco,audit]){for(const route of ['simular','economia-solar','projetos','consumo'])assert.ok(nav(h).includes('href="./'+route+'"'),route);assert.match(h,/<footer class="footer">/);}
 assert.match(nav(home),/href="#catalogo" id="client-kits-link">Ver kits/);
 const {routes,standalonePage}=await import('../scripts/catalog-standalone-routes.mjs');
 for(const [route,item] of Object.entries(routes)){
 const h=standalonePage(home,route);assert.match(h,new RegExp('data-client-route="'+route+'"'));assert.match(nav(h),/href="\.\/#catalogo"/);
 assert.ok(nav(h).includes('href="./'+route+'" aria-current="page"'));
 for(const id of ['projetos','consumo','catalogo','informacoes']){const tag=h.match(new RegExp('<section\\b[^>]*\\bid="'+id+'"[^>]*>'))[0];assert.equal(tag.includes('data-route-inactive inert hidden'),id!==item.section,id);}
 if(route==='simular')assert.equal(item.section,'catalogo');
 assert.ok(h.includes('class="hero" data-route-inactive inert hidden'));assert.match(h,/<footer class="footer">/);
 }
 const js=fs.readFileSync('cliente-dev.js','utf8');assert.match(js,/if\(dedicatedRoute==='simular'&&S\.target!==null\)openCatalogForTarget\(S\.target\)/);assert.match(js,/if\(dedicatedRoute==='consumo'\)\{openCatalogForTarget\(kwh,id\)/);
 assert.doesNotMatch(home,/<section\b[^>]*\bid="simulador"/);
 assert.match(home,/id="client-filter-workspace"[\s\S]*?id="client-search"[\s\S]*?id="client-finder"[\s\S]*?id="client-target-apply"/);
});
