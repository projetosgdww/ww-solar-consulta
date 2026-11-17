'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const admin=fs.readFileSync('admin-dev.js','utf8');
const html=fs.readFileSync('admin-dev.html','utf8');
const build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
test('composição administrativa envia apenas seleções ao serviço privado',()=>{
  assert.equal(fs.existsSync('admin-composition-core.js'),false);
  assert(admin.includes("functions.invoke('wwsolar-admin-kit-pricing'"));
  assert(admin.includes("{action:'composition',lines:composerLines}"));
  assert(!/db\.from\(['"]wwsolar_builder_costs['"]\)/.test(admin));
  assert(!/composeRows\(composerLines/.test(admin));
  assert(!html.includes('admin-composition-core.js'));
  assert(!build.includes("'admin-composition-core.js'"));
});
