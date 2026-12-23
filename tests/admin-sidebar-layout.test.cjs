'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('admin-dev.html','utf8'),js=fs.readFileSync('admin-dev.js','utf8'),css=fs.readFileSync('admin-dev.css','utf8'),build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
test('sidebar e conteúdo compartilham shell oculto até autenticação',()=>{assert.match(html,/id="admin-workspace"[^>]*hidden/);assert.match(html,/id="admin-sidebar-toggle"/);assert.match(html,/class="admin-content"/);assert.match(css,/grid-template-columns:var\(--admin-sidebar-width\) minmax\(0,1fr\)/);assert.match(js,/setWorkspaceVisible\(true\)/);assert.match(js,/setWorkspaceVisible\(false\)/);});
test('propostas possui rota própria e mantém autenticação e origem do iframe',()=>{assert.match(js,/proposalsPath='\/admin\/propostas'/);assert.match(js,/if\(updateUrl\)syncPanelUrl\(which\)/);assert.match(js,/syncPanelUrl\('proposals',true\)/);assert.doesNotMatch(js,/location\.assign\(/);assert.match(js,/window\.addEventListener\('popstate',restorePanelFromUrl\)/);assert.match(js,/event.origin!==proposalOrigin\|\|event.source!==frame.contentWindow/);assert.match(build,/join\(out,'admin','propostas.html'\)/);assert.match(build,/<base href="\/"\>/);});
test('preferência persistente e permissões existentes',()=>{assert.match(js,/wwsolar\.admin\.sidebar/);assert.match(js,/if\(which==='sellers'&&!superAdmin\)return/);assert.match(js,/for\(const name of \['sales','composer','tariffs','sellers'\]\)\$\('admin-tab-'\+name\).hidden=true/);});

test('shell autenticado tem altura da viewport e rolagem independente à direita',()=>{
 assert.match(css,/grid-template-rows:auto minmax\(0,1fr\)/);
 assert.match(css,/height:100vh;height:100dvh;overflow:hidden/);
 assert.match(css,/\.admin-workspace>\.admin-content\{\s*min-width:0;min-height:0;height:100%;overflow:auto/);
 assert.match(css,/\.admin-workspace>\.admin-sidebar\{\s*position:relative;top:auto;align-self:stretch;height:100%;min-height:0/);
 assert.match(js,/classList\.toggle\('admin-session-active',visible\)/);
 assert.match(js,/querySelector\('\.admin-content'\)\.append\(footer\)/);
 assert.match(js,/else main\.after\(footer\)/);
 assert.match(html,/id="admin-footer"/);
});
test('botão centralizado na borda e laranja com seta branca quando recolhido',()=>{
 assert.match(css,/position:absolute;top:20px;right:-1px;transform:translateX\(50%\)/);
 assert.match(css,/\.admin-workspace\.is-collapsed #admin-sidebar-toggle\{\s*background:#FA4100;border-color:#FA4100;color:#fff/);
 assert.match(css,/\.admin-workspace\.is-collapsed #admin-sidebar-toggle svg\{transform:rotate\(180deg\)\}/);
});

test('navegação entre vendas, propostas e vendedores preserva o documento e o iframe',()=>{
 const vm=require('node:vm');
 const elements=new Map();
 const make=id=>({id,hidden:false,attrs:{},classList:{toggle(key,value){this[key]=value;}},setAttribute(key,value){this.attrs[key]=value;},hasAttribute(key){return key==='src'?!!this.src:Object.hasOwn(this.attrs,key);},querySelector(){return this.content||(this.content={scrollTop:20});}});
 const $=id=>{if(!elements.has(id))elements.set(id,make(id));return elements.get(id);};
 const location={pathname:'/admin',search:'',hash:''},entries=[];
 const setUrl=url=>{const u=new URL(url,'https://example.test');Object.assign(location,{pathname:u.pathname,search:u.search,hash:u.hash});};
 const history={pushState(_s,_t,url){entries.push(url);setUrl(url);},replaceState(_s,_t,url){setUrl(url);}};
 const noop=()=>{};
 const ctx={$,location,history,ready:true,sellerReady:false,superAdmin:true,proposalOrigin:'https://example.test',clearSellerCredential:noop,loadSales:noop,loadCompositionCatalog:noop,renderTariffs:noop,renderOfficialTariffs:noop,loadCentralTariffs:noop,loadEcr:noop,loadSellers:noop};
 vm.createContext(ctx);
 vm.runInContext(js.slice(js.indexOf("const proposalsPath="),js.indexOf("async function init()")),ctx);
 ctx.showPanel('proposals');assert.equal(location.pathname,'/admin/propostas');assert.equal($('admin-proposals-panel').hidden,false);assert.equal($('admin-sales-panel').hidden,true);
 const frame=$('admin-proposals-frame');assert.equal(frame.src,'https://example.test/integracao');
 ctx.showPanel('sellers');assert.equal(location.pathname,'/admin');assert.equal(location.hash,'#sellers');assert.equal($('admin-sellers-panel').hidden,false);
 ctx.showPanel('proposals');assert.equal($('admin-proposals-frame'),frame);assert.equal(frame.src,'https://example.test/integracao');
 setUrl('/admin#tariffs');ctx.restorePanelFromUrl();assert.equal($('admin-tariffs-panel').hidden,false);
 assert.deepEqual(entries,['/admin/propostas','/admin#sellers','/admin/propostas']);
 ctx.superAdmin=false;ctx.showPanel('sellers');assert.equal($('admin-sellers-panel').hidden,true);assert.equal(location.hash,'#tariffs');
 ctx.ready=false;ctx.sellerReady=true;setUrl('/admin');ctx.restorePanelFromUrl();assert.equal(location.pathname,'/admin/propostas');
});

test('saída da administração fica no cabeçalho sem ocupar a área de conteúdo',()=>{
 const header=html.slice(html.indexOf('<header'),html.indexOf('</header>'));
 const content=html.slice(html.indexOf('<div class="admin-content">'));
 assert.match(header,/id="admin-session-logout"/);
 assert.match(header,/id="admin-session-identity"/);
 assert.doesNotMatch(content,/id="admin-session-actions"/);
});

test('navegação mobile inferior e cabeçalho com marca à esquerda e conta à direita',()=>{
 const mobile=css.slice(css.indexOf('/* No celular, as seções autorizadas ficam na barra inferior. */'));
 assert.match(mobile,/max-width:760px/);
 assert.match(mobile,/grid-template-rows:minmax\(0,1fr\) auto/);
 assert.match(mobile,/grid-row:2;grid-column:1/);
 assert.match(mobile,/\.admin-tabs button\[hidden\]\{display:none!important\}/);
 assert.match(mobile,/\.header \.brand\{\s*order:0;grid-column:1;grid-row:1;justify-self:start/);
 assert.match(mobile,/\.header \.nav\{\s*order:0;grid-column:2;grid-row:1;justify-self:end/);
});
