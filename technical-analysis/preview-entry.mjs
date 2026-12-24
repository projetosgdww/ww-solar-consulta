import {mountSingleQuoteDemo} from './single-quote-demo.mjs';
import {syntheticKits} from './catalog-import.mjs';
const root=document.getElementById('technical-demo-root');
try{
 mountSingleQuoteDemo(root,{demo:true,pilot:true,loadKits:async()=>syntheticKits.map(kit=>({
  ...kit,commercial:{issue:null,priceCents:Math.round(kit.price*100)}
 }))});
}catch(e){root.textContent='Não foi possível iniciar a demonstração.';console.error(e);}
