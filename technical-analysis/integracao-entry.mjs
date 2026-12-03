import {mountSingleQuoteDemo} from './single-quote-demo.mjs';
import {shareRequest} from './share-client.mjs';

const catalogOrigin='https://catalogo.wwplatform.com.br';
const status=document.getElementById('proposal-session-status');
const root=document.getElementById('technical-demo-root');

function getAccessToken(){
 return new Promise((resolve,reject)=>{
  const channel=new MessageChannel();
  const finish=(error,token)=>{
   clearTimeout(timeout);
   channel.port1.close();
   if(error)reject(Error(error));
   else resolve(token);
  };
  const timeout=setTimeout(()=>finish('Sessão indisponível. Reabra Propostas pelo painel do catálogo.'),8000);
  channel.port1.onmessage=({data})=>{
   if(typeof data?.accessToken==='string'&&data.accessToken)finish(null,data.accessToken);
   else finish('Sessão expirada. Entre novamente no painel do catálogo.');
  };
  window.parent.postMessage({type:'wwsolar:proposal-session'},catalogOrigin,[channel.port2]);
 });
}

async function start(){
 if(window.parent===window){
  status.textContent='Abra Propostas pelo painel administrativo do catálogo.';
  return;
 }
 try{
  const auth=await shareRequest(getAccessToken,{action:'session'});
  if(auth.authorized!==true||auth.pilot!==true)throw Error('Acesso às propostas não habilitado.');
  const {kits}=await shareRequest(getAccessToken,{action:'kits'});
  if(!Array.isArray(kits))throw Error('Catálogo indisponível.');
  mountSingleQuoteDemo(root,{authenticatedCatalog:true,getAccessToken,loadKits:async()=>kits,pilot:true});
  status.hidden=true;
 }catch(error){status.textContent=error.message||'Propostas indisponíveis.';}
}
void start();
