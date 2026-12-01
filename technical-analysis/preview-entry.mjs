import {mountTechnicalDemo} from './admin-demo.mjs';
const root=document.getElementById('technical-demo-root');
try{mountTechnicalDemo(root);}catch(e){root.textContent='Não foi possível iniciar a demonstração.';console.error(e);}
