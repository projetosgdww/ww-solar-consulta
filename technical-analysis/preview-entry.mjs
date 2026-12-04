import {mountSingleQuoteDemo} from './single-quote-demo.mjs';
const root=document.getElementById('technical-demo-root');
try{mountSingleQuoteDemo(root);}catch(e){root.textContent='Não foi possível iniciar a demonstração.';console.error(e);}
