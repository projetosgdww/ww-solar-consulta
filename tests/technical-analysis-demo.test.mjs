import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {patchAdminForTechnicalDemo} from '../technical-analysis/admin-demo-build.mjs';
test('patches actual admin only in generated build, includes session cleanup',()=>{const h=readFileSync('admin-dev.html','utf8'),j=readFileSync('admin-dev.js','utf8'),out=patchAdminForTechnicalDemo(h,j);assert.match(out.html,/id="admin-tab-technical"/);assert.match(out.js,/\['sales','composer','tariffs','technical'\]/);assert.match(out.js,/if\(ready&&!\$\('admin-technical-panel'\).hidden\)/);assert.match(out.js,/\$\('technical-demo-root'\).replaceChildren\(\)/);assert.doesNotMatch(h,/id="admin-tab-technical"/);assert.throws(()=>patchAdminForTechnicalDemo('',j));});
test('build fail closed outside dedicated branch; no persistence or network in demo',()=>{const b=readFileSync('scripts/build-technical-demo.mjs','utf8'),d=readFileSync('technical-analysis/admin-demo.mjs','utf8');assert.match(b,/branch!=='feat\/wwsolar-analise-tecnica-dev'/);assert.doesNotMatch(d,/localStorage|sessionStorage|fetch\(|\.insert\(|\.upsert\(|\.rpc\(/);assert.match(d,/disabled.disabled=true/);});
