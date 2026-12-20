import {installDialogViewport} from './dialog-viewport.mjs';
installDialogViewport(location.origin);
window.addEventListener('DOMContentLoaded',()=>{
 const kit={id:'DEMO-60KW',payload:{tipoRede:'Trifásica 380 V',inversor:'2 × inversor 30 kW, trifásico 380 V',componentesIncluidos:['2 × inversor 30 kW, trifásico 380 V']}};
 document.querySelector('#demo').append(window.WWSolarPadraoEntrada.renderKit(document,kit));
});
