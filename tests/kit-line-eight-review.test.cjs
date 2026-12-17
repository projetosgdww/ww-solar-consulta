const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('prévia administrativa removida do código público e dos assets servidos',()=>{
  assert.equal(fs.existsSync('kit-line-eight-review.js'),false);
  const admin=fs.readFileSync('admin-dev.html','utf8');
  const build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
  assert(!admin.includes('kit-line-eight-review.js'));
  assert(!build.includes("'kit-line-eight-review.js'"));
});
