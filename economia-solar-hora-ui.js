'use strict';
(function(){
const by=id=>document.getElementById(id),posts=['Fora de ponta','Intermediário','Ponta'];
const enable=by('hora-enable');if(!enable)return;
let current=null;
function input(id,label,value,step='any',max='10'){
 const wrap=document.createElement('label'),el=document.createElement('input');
 wrap.textContent=label;el.id=id;el.type='number';el.min='0';el.max=max;el.step=step;el.required=true;
 if(value!==null)el.value=String(value);wrap.append(el);return wrap;
}
for(let i=0;i<3;i++){
 const group=document.createElement('fieldset'),legend=document.createElement('legend');
 legend.textContent=posts[i];group.append(legend);
 group.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;border:1px solid #cad6d2;border-radius:8px;padding:10px';
 for(const [key,label] of [['te','TE'],['tusd','TUSD'],['fioB','Fio B integral']])group.append(input('hora-'+key+i,label+' (R$/kWh)',null));
 by('hora-rates').append(group);
}
for(const [key,label,values] of [['grid','Distribuição do consumo da rede (%)',[50,20,30]],['export','Distribuição da injeção (%)',[100,0,0]]]){
 const group=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=label;group.append(legend);
 group.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;border:1px solid #cad6d2;border-radius:8px;padding:10px';
 posts.forEach((p,i)=>group.append(input('hora-'+key+i,p,values[i],'any','100')));by('hora-shares').append(group);
}
function number(id){const e=by(id);return e.value===''?NaN:Number(e.value);}
function render(){
 by('hora-fields').hidden=!enable.checked;
 const out=by('hora-results'),status=by('hora-status');out.replaceChildren();status.textContent='';
 if(!enable.checked||!current)return;
 const {v,year,profile}=current;
 try{
  const arr=k=>posts.map((_,i)=>number('hora-'+k+i));
  const rates=posts.map((_,i)=>({te:number('hora-te'+i),tusd:number('hora-tusd'+i),fioB:number('hora-fioB'+i)}));
  const r=window.WWSolarHoraCerta.calculate({...v,year,gridShares:arr('grid'),exportShares:arr('export'),rates,flat:profile});
  const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),q=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
  const rows=[['Consumo da rede',q(r.grid)+' kWh'],['Energia injetada',q(r.injected)+' kWh'],['Energia compensada por posto',r.used.map(q).join(' / ')+' kWh'],['Fatura de energia convencional',money(r.flatAfter)],['Fatura de energia por horário',money(r.after)],['Diferença por horário − convencional',money(r.difference)],['Economia mensal por horário',money(r.saving)],['Fio B estimado sem tributos',money(r.wire)]];
  for(const [a,b] of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=a;dd.textContent=b;out.append(dt,dd);}
  status.textContent='Cenário ilustrativo para '+year+'. Tarifas convencionais da referência '+profile.reference+'.';
 }catch{status.textContent='Preencha TE, TUSD e Fio B dos três postos. Cada distribuição deve somar 100%.';}
}
by('hora-certa-study').addEventListener('input',render);
window.WWSolarHoraCertaUI=Object.freeze({update(v,year,profile){current={v,year,profile};render();}});
})();
