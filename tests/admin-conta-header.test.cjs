'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('admin-dev.html','utf8'),js=fs.readFileSync('admin-dev.js','utf8'),css=fs.readFileSync('admin-dev.css','utf8');
test('conta fica no cabeçalho e abre menu com identificação e saída',()=>{
 const head=html.slice(html.indexOf('<header'),html.indexOf('</header>'));
 const area=html.slice(html.indexOf('<div class="admin-content">'));
 assert.match(head,/<details id="admin-session-actions" class="admin-account" hidden>/);
 assert.match(head,/<summary aria-label="Abrir menu da conta">/);
 assert.match(head,/id="admin-session-identity"/);assert.match(head,/id="admin-session-logout"/);
 assert.doesNotMatch(area,/id="admin-session-actions"/);
 assert.match(css,/\.admin-account\[hidden\]\{display:none\}/);
});
test('administrador e vendedor exibem conta e preservam função de saída',()=>{
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,textContent:'',value:'',classList:{add(){}},setAttribute(){},hasAttribute(){return false;}});return nodes.get(id)};
 const noop=()=>{},ctx={document:{},$:get,ready:false,sellerReady:false,superAdmin:false,pendingSellerUser:null,Date,clearSellerCredential:noop,syncPanelUrl:noop,setWorkspaceVisible:noop,restorePanelFromUrl:noop,loadSaleKits:noop,probeSuperAdminSellers:noop,probeFotus:noop,proposalOrigin:'https://example.test'};
 vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('function enableAdmin()'),js.indexOf('async function signInAdmin(')),ctx);
 ctx.enableAdmin();assert.equal(get('admin-session-actions').hidden,false);assert.equal(get('admin-session-identity').textContent,'Administrador');assert.equal(get('admin-session-logout').textContent,'Sair');
 ctx.enableSeller({full_name:'Vendedor de teste'});assert.equal(get('admin-session-actions').hidden,false);assert.equal(get('admin-session-identity').textContent,'Vendedor: Vendedor de teste');assert.equal(get('admin-session-logout').textContent,'Sair');
 assert.match(js,/\$\('admin-session-logout'\)\.addEventListener\('click',\(\)=>void signOutAdmin\(\)\)/);
 assert.match(js,/admin-session-actions'\)\.open=false/);
});
