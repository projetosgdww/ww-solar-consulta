import {renderCustomer,renderProposal} from './single-quote-demo.mjs';
const root=document.getElementById('technical-report-root'),status=document.getElementById('report-status');
const token=location.hash.slice(1);let expires=0,shown=false,busy=false;
function unavailable(){root.replaceChildren();status.textContent='Relatório indisponível, revogado ou expirado.';shown=false;}
async function refresh(){if(busy)return;busy=true;try{
 if(!/^[a-f0-9]{64}$/.test(token)){unavailable();return;}
 const r=await fetch('/api/technical-share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'read',token}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!r.ok){unavailable();return;}
 const {snapshot,expiresAt}=await r.json();expires=Date.parse(expiresAt);if(!Number.isFinite(expires)||expires<=Date.now()){unavailable();return;}
 if(!shown){
  if(snapshot.schemaVersion===3||snapshot.schemaVersion===4)renderProposal(root,snapshot);
  else renderCustomer(root,snapshot,false);
  root.querySelectorAll('a[href^="#ta-"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const id=a.getAttribute('href').slice(1);document.getElementById(id)?.scrollIntoView({block:'start',behavior:'smooth'});}));
  shown=true;
 }
 status.textContent='Link válido até '+new Date(expires).toLocaleString('pt-BR')+'.';
 }catch{unavailable();}finally{busy=false;}}
 void refresh();setInterval(()=>{if(expires&&Date.now()>=expires)unavailable();else void refresh();},15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
