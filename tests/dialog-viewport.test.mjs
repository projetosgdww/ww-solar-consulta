import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installDialogViewport} from '../technical-analysis/dialog-viewport.mjs';

test('aceita apenas a área visível enviada pelo painel autorizado',()=>{
 const properties={},attributes={},sent=[],handlers={};let notify;
 const parent={postMessage:(data,origin)=>sent.push({data,origin})};
 const view={parent,addEventListener:(type,fn)=>handlers[type]=fn,
  MutationObserver:class{constructor(fn){notify=fn;}observe(){} }};
 const root={style:{setProperty:(k,v)=>properties[k]=v},setAttribute:(k,v)=>attributes[k]=v};
 installDialogViewport('https://catalogo.example',view,{documentElement:root});
 assert.equal(sent[0].origin,'https://catalogo.example');
 const data={type:'wwsolar:dialog-viewport',top:2400,height:540};
 handlers.message({source:parent,origin:'https://outro.example',data});
 handlers.message({source:{},origin:'https://catalogo.example',data});
 assert.equal(attributes['data-ww-dialog-viewport'],undefined);
 handlers.message({source:parent,origin:'https://catalogo.example',data});
 assert.equal(properties['--ww-dialog-top'],'2400px');
 assert.equal(properties['--ww-dialog-height'],'540px');
 notify([{target:{tagName:'DIALOG',open:true}}]);
 assert.equal(sent.length,2);
});

test('diálogos técnicos limitam altura à região visível',()=>{
 const css=readFileSync(new URL('../technical-analysis/preview.css',import.meta.url),'utf8');
 assert.match(css,/top:calc\(var\(--ww-dialog-top\) \+ var\(--ww-dialog-height\)\/2\)/);
 assert.match(css,/max-height:calc\(var\(--ww-dialog-height\) - 24px\)/);
});
