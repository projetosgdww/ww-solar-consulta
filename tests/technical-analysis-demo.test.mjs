import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {patchAdminForTechnicalDemo} from '../technical-analysis/admin-demo-build.mjs';
test('patches actual admin only in generated build, includes session cleanup',()=>{const h=readFileSync('admin-dev.html','utf8'),j=readFileSync('admin-dev.js','utf8'),out=patchAdminForTechnicalDemo(h,j);assert.match(out.html,/id="admin-tab-technical"/);assert.match(out.js,/\['sales','composer','tariffs','technical'\]/);assert.match(out.js,/if\(ready&&!\$\('admin-technical-panel'\).hidden\)/);assert.match(out.js,/\$\('technical-demo-root'\).replaceChildren\(\)/);assert.doesNotMatch(h,/id="admin-tab-technical"/);assert.throws(()=>patchAdminForTechnicalDemo('',j));});
test('build fail closed outside dedicated branch; no persistence or network in demo',()=>{const b=readFileSync('scripts/build-technical-demo.mjs','utf8'),d=readFileSync('technical-analysis/admin-demo.mjs','utf8');assert.match(b,/branch!=='feat\/wwsolar-analise-tecnica-dev'/);assert.doesNotMatch(d,/localStorage|sessionStorage|fetch\(|\.insert\(|\.upsert\(|\.rpc\(/);assert.match(d,/disabled.disabled=true/);});

test('opções de propostas exibem geração média após potência',async()=>{
 const {proposalKitLabel}=await import('../technical-analysis/single-quote-demo.mjs');
 const label=proposalKitLabel({price:4933.14,title:'Kit Solar WW 2,48 kWp · Deye · Solar N Plus 620 Wp · Cerâmica',payload:{potenciaKwp:2.48,inversor:'Deye | SUN-M225G4-EU-Q0-I | 2,25 kW'}});
 assert.match(label,/^2,48 kWp · 317,44 kWh\/mês · Deye/);
 assert.doesNotMatch(label,/WW-FOT|WW-SOO|WW-SOU/);
 assert.match(label,/Cerâmica · R\$\s*4\.933,14$/);
});
