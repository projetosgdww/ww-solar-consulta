const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('rascunho comercial privado não existe no repositório público nem no build',()=>{
  assert.equal(fs.existsSync('kit-line-commercial-v2.js'),false);
  const build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
  const admin=fs.readFileSync('admin-dev.html','utf8');
  assert(!build.includes("'kit-line-commercial-v2.js'"));
  assert(!admin.includes('kit-line-commercial-v2.js'));
});
