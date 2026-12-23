'use strict';
(() => {
 const $=id=>document.getElementById(id),engine=globalThis.WWSolarHybrid,loads=[];
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
 const duration=h=>!Number.isFinite(h)?'Sem excedente':Math.round(h*60)<1?'0 min':Math.floor(Math.round(h*60)/60)+'h'+String(Math.round(h*60)%60).padStart(2,'0');
 const system=['pv','battery','inverter','chargeLimit','dischargeLimit'];
 const number=id=>$(id).value===''?NaN:Number($(id).value);
 for(const [id,a] of Object.entries(engine.appliances)){const o=document.createElement('option');o.value=id;o.textContent=a.name;$('appliance').append(o);}
 $('appliance').value='ac9';
 function selectAppliance(){
  const key=$('appliance').value;
  $('watts').value=engine.appliances[key].watts;
  $('custom-label').hidden=key!=='custom';
  draft();
 }
 function draft(){
  const watts=number('watts'),qty=number('qty'),hours=number('hours');
  $('draft-energy').textContent=[$('watts'),$('qty'),$('hours')].every(x=>x.checkValidity())?fmt(watts*qty*hours/1000)+' kWh':'—';
 }
 function inputs(){
  const x={};for(const id of system)x[id]=number(id);
  // Premissas internas do motor. A tela do cliente calcula a autonomia.
  return {...x,pvActual:0,localShare:1,startSoc:.2,sunHours:0,dod:.8,dischargeEff:.95,inverterEff:.9,chargeEff:.95,aging:1.3,targetSoc:1,loads};
 }
 function render(){
  const list=$('items');list.replaceChildren();
  $('count').textContent=loads.length+' '+(loads.length===1?'item':'itens');
  $('empty').hidden=loads.length>0;$('clear').hidden=loads.length===0;
  loads.forEach((l,i)=>{
   const box=document.createElement('div');box.className='item';
   const text=document.createElement('div'),title=document.createElement('strong'),sub=document.createElement('small');
   title.textContent=l.name;sub.textContent=l.qty+' × '+fmt(l.watts)+' W · '+fmt(l.hours)+' h/noite · '+fmt(l.watts*l.qty*l.hours/1000)+' kWh';
   text.append(title,sub);const remove=document.createElement('button');remove.type='button';remove.textContent='Remover';remove.setAttribute('aria-label','Remover '+l.name);
   remove.addEventListener('click',()=>{loads.splice(i,1);render();});box.append(text,remove);list.append(box);
  });
  $('result').hidden=loads.length===0;
  const x=inputs();
  try{
   if(!loads.length)return;
   const r=engine.calculate(x);
   $('duration').textContent=r.powerOk?(r.completed?'Até '+duration(r.hours):duration(r.hours)):'Potência insuficiente';
   $('status').textContent=!r.powerOk?'Os aparelhos juntos exigem mais potência que o limite estimado.':r.energyOk?'A bateria pode atender ao tempo informado.':'A energia estimada não cobre todo o tempo informado.';
   $('total').textContent=fmt(r.energy)+' kWh';$('available').textContent=fmt(r.usableAc)+' kWh';
   $('battery-count').textContent='Baterias estimadas por energia · '+r.requiredBatteries+' '+(r.requiredBatteries===1?'bateria':'baterias')+' para o uso informado.';

  }catch(e){
   $('duration').textContent='—';$('status').textContent='Confira os dados do sistema.';
   $('total').textContent=$('available').textContent='—';$('battery-count').textContent='';
  }
 }
 $('appliance').addEventListener('change',selectAppliance);
 $('load-form').addEventListener('input',draft);
 $('load-form').addEventListener('submit',e=>{
  e.preventDefault();if(!$('load-form').checkValidity())return;
  const key=$('appliance').value,name=key==='custom'?($('custom-name').value.trim()||'Outro equipamento'):engine.appliances[key].name;
  loads.push({name,watts:number('watts'),qty:number('qty'),hours:number('hours')});render();
 });
 $('clear').addEventListener('click',()=>{loads.length=0;render();});
 const params=new URLSearchParams(location.search);
 const incoming=engine.kitPreset(Object.fromEntries(system.map(k=>[k,params.has(k)?Number(params.get(k)):NaN])));
 if(incoming){$('preset').value='custom';for(const [k,v] of Object.entries(incoming))$(k).value=v;}
 else if(params.get('manual')==='1'){
  $('system-settings').open=true;$('preset').value='custom';
  for(const id of system)$(id).value='';
  $('system-settings').querySelector('summary').textContent='Informar bateria e sistema do kit';
 }
 $('preset').addEventListener('change',()=>{const p=engine.presets[$('preset').value];if(p.pv)for(const id of system)$(id).value=p[id];render();});
 for(const id of system)$(id).addEventListener('input',()=>{$('preset').value='custom';render();});
 selectAppliance();render();
})();
