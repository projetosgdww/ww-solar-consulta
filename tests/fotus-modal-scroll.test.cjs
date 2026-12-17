'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const js=fs.readFileSync('cliente-dev.js','utf8');
const css=fs.readFileSync('cliente-dev.css','utf8');

test('modal de detalhes preserva rolagem e evita focus scroll ao abrir e fechar',()=>{
 assert.match(js,/modalScrollPosition=\{left:window\.scrollX,top:window\.scrollY\}/);
 assert.match(js,/modalTitle\.focus\(\{preventScroll:true\}\)/);
 assert.match(js,/action\.focus\(\{preventScroll:true\}\)/);
 assert.match(js,/window\.requestAnimationFrame\(\(\)=>\{[\s\S]*?window\.scrollTo\(position\.left,position\.top\)/);
 assert.match(js,/root\.style\.scrollBehavior='auto'/);
 assert.match(css,/#client-product-grid \.ww-kit-pe-dialog\{position:fixed!important;inset:0;margin:auto/);
 assert.match(css,/#client-product-grid \.ww-kit-pe-dialog\[open\]\{display:flex;flex-direction:column\}/);
 assert.match(css,/#client-product-grid \.ww-kit-pe-modal-body\{min-height:0;overflow:auto;overscroll-behavior:contain/);
 assert.match(css,/max-height:calc\(100dvh - 24px\)/);
});
