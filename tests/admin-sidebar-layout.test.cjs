'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('admin-dev.html','utf8'),js=fs.readFileSync('admin-dev.js','utf8'),css=fs.readFileSync('admin-dev.css','utf8'),build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
test('sidebar e conteúdo compartilham shell oculto até autenticação',()=>{assert.match(html,/id="admin-workspace"[^>]*hidden/);assert.match(html,/id="admin-sidebar-toggle"/);assert.match(html,/class="admin-content"/);assert.match(css,/grid-template-columns:var\(--admin-sidebar-width\) minmax\(0,1fr\)/);assert.match(js,/setWorkspaceVisible\(true\)/);assert.match(js,/setWorkspaceVisible\(false\)/);});
test('propostas possui rota própria e mantém autenticação e origem do iframe',()=>{assert.match(js,/proposalsPath='\/admin\/propostas'/);assert.match(js,/if\(which==='proposals'&&!onProposalsPage\(\)\)/);assert.match(js,/if\(!onProposalsPage\(\)\)\{openProposals\(\);return;\}/);assert.match(js,/event.origin!==proposalOrigin\|\|event.source!==frame.contentWindow/);assert.match(build,/join\(out,'admin','propostas.html'\)/);assert.match(build,/<base href="\/"\>/);});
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
