'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const clientHtml=fs.readFileSync('cliente-dev.html','utf8');
const adminHtml=fs.readFileSync('admin-dev.html','utf8');
const adminJs=fs.readFileSync('admin-dev.js','utf8');
test('login legado do cliente não aparece antes da consulta pública',()=>{
 assert.match(clientHtml,/id="client-entry" hidden>/);
 assert.match(clientHtml,/<section id="client-app" hidden>/);
});
test('administrador possui login exclusivo e navegação separada',()=>{
 for(const id of ['admin-signin','admin-signin-form','admin-signin-email','admin-signin-password','admin-signin-submit','admin-session-logout'])
  assert.match(adminHtml,new RegExp('id="'+id+'"'));
 assert.match(adminHtml,/id="admin-tab-sales"/);
 assert.match(adminHtml,/id="admin-tab-composer"/);
 assert.doesNotMatch(adminHtml,/id="admin-tab-clients"/);
 assert.match(adminJs,/db\.auth\.signInWithPassword/);
 assert.match(adminJs,/app_metadata\?\.wwsolar_role!=='admin'/);
 assert.match(adminJs,/db\.auth\.signOut\(\)/);
 assert.match(adminJs,/function enableAdmin\(user\)/);
});

test('painel sincroniza kits públicos e o lote Fotus e pagina cadastros comerciais',async()=>{
 const vm=require('node:vm'),C=require('../cliente-core.js');
 const snapshot=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));
 const sou=JSON.parse(fs.readFileSync('dados/ww-kits-sou-20261219.json','utf8'));
 const [first,second]=snapshot.items;
 const manifest={version:1,databaseIdPattern:'^WW-FOTUS-',groups:[{...snapshot,type:'fotus'}]};
 const legacy=Array.from({length:501},(_,i)=>({id:'LEG-'+i,title:'Kit legado '+i,price:1000,active:true,approved:true}));
 const records=[{...first,approved:true},{...second,approved:true,price:second.price+10},...legacy];
 const nodes=new Map(),ranges=[];
 const make=()=>({children:[],value:'',textContent:'',hidden:false,disabled:false,replaceChildren(){this.children=[];},append(x){this.children.push(x);}});
 const $=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);};
 const published={id:'WW-FOTUS-30-40-CERAMICA-01',kind:'kit',title:'Kit solar 31 kWp',price:52016.50,active:true,approved:true,payload:{potenciaKwp:31}};
 records.push(published);
 const codes=Object.fromEntries([...snapshot.items,...sou.items,published].map((p,i)=>[p.id,'WW-FOT-00248-C-'+String(i+1).padStart(4,'0')]));
 const db={rpc:async name=>({data:name==='wwsolar_public_kit_codes'?codes:name==='wwsolar_public_catalog_v2'?[published]:[{id:published.id,details:{inversor:'Solplanet',fixacao:'Cerâmica',componentesIncluidos:['1 × estrutura telhado','1 × perfil alumínio','1 × cabo vermelho','1 × cabo preto','1 × par MC4']}}],error:null}),from(){return {select(){return this;},eq(){return this;},order(){return this;},range(from,to){ranges.push([from,to]);return Promise.resolve({data:records.slice(from,to+1),error:null});}}}};
 const context={document:{},window:{WWSolarClienteCore:C},location:{hostname:'282dba80.ww-solar.pages.dev'},ready:true,db,$,
   saleKits:[],salePublicKits:[],saleEligible:new Set(),saleCatalogEpoch:0,
   element:(tag,text)=>({tag,text,value:''}),money:String,status:()=>{},fetch:async url=>({ok:true,json:async()=>manifest})};
 vm.createContext(context);
 vm.runInContext(adminJs.slice(adminJs.indexOf('const saleSnapshotHost='),adminJs.indexOf('async function saveSale(event){')),context);
 await context.loadSaleKits();
 assert.equal(context.salePublicKits.length,1220);
 assert.equal($('sale-public-kit').children.length,1221);
 assert.equal(context.saleKits.length,1220);
 assert.equal(context.saleEligible.size,2);
 assert.ok(context.saleEligible.has(published.id));assert.ok(context.saleEligible.has(first.id));assert.ok(!context.saleEligible.has(second.id));
 assert.equal(ranges.length,2);
 assert.equal($('sale-kit').disabled,false);
 $('sale-public-search').value=second.id;context.renderPublicSaleKits();
 assert.equal($('sale-public-kit').children.length,2);
 assert.match($('sale-public-kit').children[1].text,/Catálogo público/);
});


test('registro de venda sem caixas de conferência individual',()=>{
 assert.doesNotMatch(adminHtml,/sale-confirmations|sale-confirm-stock|sale-confirm-price|sale-confirm-tech/);
 assert.doesNotMatch(adminJs,/sale-confirm-stock|sale-confirm-price|sale-confirm-tech/);
});

test('valor da venda é formatado em reais durante a digitação',()=>{
 const vm=require('node:vm'),ctx={};vm.createContext(ctx);
 vm.runInContext(adminJs.slice(adminJs.indexOf('function parseBrlCents('),adminJs.indexOf('function bindSaleAmount(')),ctx);
 let value='',caret=0;
 for(const digit of '15000'){
  value=value.slice(0,caret)+digit+value.slice(caret);
  const formatted=ctx.formatSaleAmount(value,caret+1);
  value=formatted.text;caret=formatted.caret;
 }
 assert.equal(value,'15.000,00');assert.equal(caret,6);
 assert.equal(ctx.parseBrlCents(value),1500000);
 assert.equal(ctx.formatSaleAmount('8260,98',7).text,'8.260,98');
 assert.equal(ctx.parseBrlCents('8.260,98'),826098);
 assert.equal(ctx.formatSaleAmount('',0).text,'');
});
test('histórico informa falha separadamente do resultado do registro',()=>{
 assert.match(adminHtml,/id="sale-history-status"/);
 assert.match(adminJs,/historyStatus\.textContent='Não foi possível consultar o histórico de vendas\.'/);
});
