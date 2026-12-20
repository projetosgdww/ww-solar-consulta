// O painel hospeda esta página em um iframe de altura total. O painel informa
// a parte visível para posicionar os diálogos na área de leitura atual.
export function installDialogViewport(catalogOrigin,view=window,doc=document){
 if(view.parent===view)return;
 const root=doc.documentElement;
 view.addEventListener('message',event=>{
  if(event.source!==view.parent||event.origin!==catalogOrigin||event.data?.type!=='wwsolar:dialog-viewport')return;
  const {top,height}=event.data;
  if(!Number.isFinite(top)||!Number.isFinite(height)||top<0||height<80)return;
  root.style.setProperty('--ww-dialog-top',Math.round(top)+'px');
  root.style.setProperty('--ww-dialog-height',Math.round(height)+'px');
  root.setAttribute('data-ww-dialog-viewport','');
 });
 const request=()=>view.parent.postMessage({type:'wwsolar:dialog-viewport-request'},catalogOrigin);
 const observer=new view.MutationObserver(records=>{
  if(records.some(record=>record.target.tagName==='DIALOG'&&record.target.open))request();
 });
 observer.observe(root,{subtree:true,attributes:true,attributeFilter:['open']});
 request();
}
