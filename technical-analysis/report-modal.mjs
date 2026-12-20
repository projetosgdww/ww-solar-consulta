const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
const svg=(tag,attrs)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));return node;};
let nextId=0;

export function reportModal(title,...nodes){
 const container=el('div',undefined,'ta-report-modal-entry'),button=el('button',undefined,'ta-modal-trigger'),dialog=el('dialog',undefined,'ta-report-modal');
 const id='ta-report-modal-'+(++nextId),heading=el('h3',title),close=el('button','Fechar','ta-modal-close'),top=el('div',undefined,'ta-modal-heading'),body=el('div',undefined,'ta-modal-body');
 heading.id=id+'-title';dialog.id=id;dialog.setAttribute('aria-labelledby',heading.id);
 button.type='button';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',id);
 const arrow=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});arrow.append(svg('path',{d:'M5 12h14m-6-6 6 6-6 6',fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round'}));
 button.append(el('span',title),arrow);close.type='button';top.append(heading,close);body.append(...nodes);dialog.append(top,body);
 button.addEventListener('click',()=>dialog.showModal());close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>button.focus({preventScroll:true}));container.append(button,dialog);return container;
}
