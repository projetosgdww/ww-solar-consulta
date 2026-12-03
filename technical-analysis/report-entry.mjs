import {renderCustomer,renderProposal} from './single-quote-demo.mjs';
import {isShareToken} from './share-core.mjs';
const root=document.getElementById('technical-report-root'),status=document.getElementById('report-status');
let token=location.hash.slice(1),revision=0,expires=0,shown=false,busy=false;
function unavailable(){root.replaceChildren();status.textContent='Relatório indisponível, revogado ou expirado.';shown=false;}
async function refresh(){if(busy)return;busy=true;const reading=revision;try{
 if(!isShareToken(token)){unavailable();return;}
 const r=await fetch('/api/technical-share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'read',token}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(reading!==revision)return;
 if(!r.ok){unavailable();return;}
 const {snapshot,expiresAt}=await r.json();
 if(reading!==revision)return;
 expires=Date.parse(expiresAt);if(!Number.isFinite(expires)||expires<=Date.now()){unavailable();return;}
 if(!shown){
  if(snapshot.schemaVersion===3||snapshot.schemaVersion===4)renderProposal(root,snapshot);
  else renderCustomer(root,snapshot,false);
  root.querySelectorAll('a[href^="#ta-"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const id=a.getAttribute('href').slice(1);document.getElementById(id)?.scrollIntoView({block:'start',behavior:'smooth'});}));
  shown=true;
 }
 status.textContent=(snapshot.schemaVersion===4?(snapshot.quote?.priceStatus==='fixed'?'Link, proposta e preço válidos até ':'Link e proposta válidos até '):'Link válido até ')+new Date(expires).toLocaleString('pt-BR')+'.';
 }catch{if(reading===revision)unavailable();}finally{if(reading===revision)busy=false;}}
window.addEventListener('hashchange',()=>{
 const next=location.hash.slice(1);
 if(next===token)return;
 token=next;revision++;expires=0;shown=false;busy=false;
 root.replaceChildren();status.textContent='Carregando proposta…';
 void refresh();
});
 void refresh();setInterval(()=>{if(expires&&Date.now()>=expires)unavailable();else void refresh();},15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
