function patchAdminForTechnicalDemo(html,js){
 const replaceOnce=(s,a,b)=>{if(s.split(a).length!==2)throw Error("Ponto de integração divergente: "+a.slice(0,80));return s.replace(a,b);};
 html=replaceOnce(html,'</head>','<link rel="stylesheet" href="./technical-analysis/admin-demo.css"></head>');
 html=replaceOnce(html,'</div>\n<section id="admin-sales-panel"','  <button id="admin-tab-technical" type="button" aria-pressed="false" data-admin-panel="technical"><span aria-hidden="true">▥</span><strong>Análise Técnica</strong><small>Homologação visual</small></button>\n</div>\n<section id="admin-sales-panel"');
 html=replaceOnce(html,'</main>','<section id="admin-technical-panel" class="admin-orders-panel" hidden aria-label="Análise técnica em homologação"><div id="technical-demo-root"><p>Carregando demonstração...</p></div></section>\n</main>');
 js=replaceOnce(js,"['sales','composer','tariffs']","['sales','composer','tariffs','technical']");
 js=replaceOnce(js," if(which==='sales')void loadSales();"," if(which==='technical')void import('./technical-analysis/single-quote-demo.mjs').then(m=>{if(ready&&!$('admin-technical-panel').hidden)m.mountSingleQuoteDemo($('technical-demo-root'),{authenticatedCatalog:true,getAccessToken:async()=>{const {data,error}=await db.auth.getSession();if(error)throw Error('Sessão indisponível');return data.session?.access_token;},loadKits:async()=>{const api=await import('./technical-analysis/catalog-import.mjs');return api.readApprovedKits(db);}});}).catch(()=>{$('technical-demo-root').textContent='Demonstração indisponível.';});\n if(which==='sales')void loadSales();");
 js=replaceOnce(js," $('admin-tariffs-panel').hidden=true;centralState=null;"," $('admin-technical-panel').hidden=true;$('technical-demo-root').replaceChildren();\n $('admin-tariffs-panel').hidden=true;centralState=null;");
 js=replaceOnce(js,"$('admin-tab-composer').addEventListener('click',()=>showPanel('composer'));","$('admin-tab-composer').addEventListener('click',()=>showPanel('composer'));\n$('admin-tab-technical').addEventListener('click',()=>showPanel('technical'));");
 return {html,js};
}
export {patchAdminForTechnicalDemo};
