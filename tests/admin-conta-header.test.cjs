'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('admin-dev.html','utf8'),js=fs.readFileSync('admin-dev.js','utf8'),css=fs.readFileSync('admin-dev.css','utf8');
test('identificação e saída ficam diretamente no cabeçalho',()=>{
 const head=html.slice(html.indexOf('<header'),html.indexOf('</header>'));
 const area=html.slice(html.indexOf('<div class="admin-content">'));
 assert.match(head,/<div id="admin-session-actions" class="admin-account" hidden>/);
 assert.match(head,/<button id="admin-session-logout"[^>]*aria-label="Sair da conta"/);
 assert.match(head,/<svg[^>]*aria-hidden="true"/);assert.doesNotMatch(head,/>Conta<\//);
 assert.match(head,/id="admin-session-identity"/);assert.match(head,/id="admin-session-logout"/);
 assert.doesNotMatch(area,/id="admin-session-actions"/);
 assert.match(css,/\.admin-account\[hidden\]\{display:none\}/);
});
test('administrador e vendedor exibem conta e preservam função de saída',()=>{
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,textContent:'',value:'',classList:{add(){}},setAttribute(){},hasAttribute(){return false;}});return nodes.get(id)};
 const noop=()=>{},ctx={document:{},$:get,ready:false,sellerReady:false,superAdmin:false,pendingSellerUser:null,Date,clearSellerCredential:noop,syncPanelUrl:noop,setWorkspaceVisible:noop,restorePanelFromUrl:noop,loadSaleKits:noop,probeSuperAdminSellers:noop,probeFotus:noop,proposalOrigin:'https://example.test'};
 vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('function enableAdmin(user)'),js.indexOf('async function signInAdmin(')),ctx);
 ctx.enableAdmin({user_metadata:{full_name:'Admin de teste'}});assert.equal(get('admin-session-actions').hidden,false);assert.equal(get('admin-session-identity').textContent,'Admin de teste');
 ctx.enableSeller({full_name:'Vendedor de teste'});assert.equal(get('admin-session-actions').hidden,false);assert.equal(get('admin-session-identity').textContent,'Vendedor de teste');
 assert.match(js,/\$\('admin-session-logout'\)\.addEventListener\('click',\(\)=>void signOutAdmin\(\)\)/);
 assert.match(js,/admin-session-actions'\)\.hidden=true/);
 assert.doesNotMatch(js,/admin-session-logout'\)\.textContent\s*=/);
});
