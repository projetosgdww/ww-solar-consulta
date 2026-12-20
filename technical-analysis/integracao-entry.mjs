import {mountSingleQuoteDemo} from './single-quote-demo.mjs';
import {shareRequest} from './share-client.mjs';
import {installDialogViewport} from './dialog-viewport.mjs';

const officialCatalogOrigin='https://catalogo.wwplatform.com.br';
const modalPreviewOrigin='https://feat-modais-catalogo-viewport-dev-20261220.ww-solar.pages.dev';
const previewCatalogOrigin=location.hostname==='feat-modais-viewport-dev-20261220.ww-solar-propostas.pages.dev'
 ?modalPreviewOrigin:'https://feat-vendedores-propostas-pa.ww-solar.pages.dev';
const isPreviewHost=location.hostname==='ww-solar-propostas-preview.pages.dev'||location.hostname.endsWith('.ww-solar-propostas-preview.pages.dev')||location.hostname.endsWith('.ww-solar-propostas.pages.dev');
function resolveCatalogOrigin(){
 if(!isPreviewHost)return officialCatalogOrigin;
 try{
  const ref=document.referrer?new URL(document.referrer).origin:'';
  if(ref===previewCatalogOrigin||ref===officialCatalogOrigin)return ref;
 }catch{}
 return previewCatalogOrigin;
}
const catalogOrigin=resolveCatalogOrigin();
installDialogViewport(catalogOrigin);
const status=document.getElementById('proposal-session-status');
const root=document.getElementById('technical-demo-root');

function reportHeight(){
 if(window.parent===window)return;
 let queued=false,lastHeight=0;
 const send=()=>{
  queued=false;
  const height=Math.ceil(document.body.getBoundingClientRect().height);
  if(height>0&&height!==lastHeight){lastHeight=height;window.parent.postMessage({type:'wwsolar:proposal-height',height},catalogOrigin);}
 };
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(send);}};
 new ResizeObserver(schedule).observe(document.body);
 window.addEventListener('resize',schedule);
 schedule();
}
reportHeight();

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
  status.textContent='Abra Propostas pelo painel comercial do catálogo.';
  return;
 }
 try{
  const auth=await shareRequest(getAccessToken,{action:'session'});
  if(auth.authorized!==true||auth.pilot!==true)throw Error('Acesso às propostas não habilitado.');
  const {kits}=await shareRequest(getAccessToken,{action:'kits'});
  if(!Array.isArray(kits))throw Error('Catálogo indisponível.');
  mountSingleQuoteDemo(root,{
   authenticatedCatalog:true,
   getAccessToken,
   loadKits:async()=>kits,
   pilot:true,
   sellerMode:auth.role==='seller',
   canViewHistory:auth.role==='seller'||(auth.role==='admin'&&auth.isSuperAdmin===true)
  });
  status.hidden=true;
 }catch(error){status.textContent=error.message||'Propostas indisponíveis.';}
}
void start();
