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
  for(const id of ['pvActual','sunHours'])x[id]=number(id);
  for(const id of ['localShare','startSoc'])x[id]=number(id)/100;
  // Premissas internas de estimativa, sem campos técnicos de perdas na tela.
  return {...x,dod:.8,dischargeEff:.95,inverterEff:.9,chargeEff:.95,aging:1.3,targetSoc:1,loads};
 }
 function render(){
  const list=$('items');list.replaceChildren();
  $('count').textContent=loads.length+' '+(loads.length===1?'item':'itens');
  $('empty').hidden=loads.length>0;$('clear').hidden=loads.length===0;
  loads.forEach((l,i)=>{
   const box=document.createElement('div');box.className='item';
   const text=document.createElement('div'),title=document.createElement('strong'),sub=document.createElement('small');
   title.textContent=l.name;sub.textContent=l.qty+' × '+fmt(l.watts)+' W · '+fmt(l.hours)+' h/noite';
   text.append(title,sub);const remove=document.createElement('button');remove.type='button';remove.textContent='Remover';remove.setAttribute('aria-label','Remover '+l.name);
   remove.addEventListener('click',()=>{loads.splice(i,1);render();});box.append(text,remove);list.append(box);
  });
  $('result').hidden=loads.length===0;
  const x=inputs();
  try{
   // O cálculo de recarga independe dos aparelhos cadastrados.
   const r=engine.calculate({...x,loads:loads.length?loads:[{watts:1,qty:1,hours:1}]});
   $('duration').textContent=r.powerOk?duration(r.hours):'Potência insuficiente';
   $('status').textContent=!r.powerOk?'Os aparelhos juntos exigem mais potência que o limite estimado.':r.energyOk?'A bateria pode atender ao tempo informado.':'A energia estimada não cobre todo o tempo informado.';
   $('total').textContent=fmt(r.energy)+' kWh';$('available').textContent=fmt(r.usableAc)+' kWh';
   $('battery-count').textContent='Estimativa por energia · '+r.requiredBatteries+' '+(r.requiredBatteries===1?'bateria':'baterias')+' para o uso informado.';
   $('charge-time').textContent=duration(r.chargeHours);
   $('charge-status').textContent=r.targetReached?'A meta de carga pode ser atingida nesse período.':'A sobra solar estimada não atinge a meta nesse período.';
   $('export').textContent='Excedente potencial para a rede · '+fmt(r.exportEnergy)+' kWh';
  }catch(e){
   $('duration').textContent='—';$('status').textContent='Confira os dados do sistema e da recarga.';
   $('total').textContent=$('available').textContent='—';$('battery-count').textContent='';
   $('charge-time').textContent='—';$('charge-status').textContent='Confira os dados de recarga.';$('export').textContent='';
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
 $('preset').addEventListener('change',()=>{const p=engine.presets[$('preset').value];if(p.pv)for(const id of system)$(id).value=p[id];render();});
 for(const id of system)$(id).addEventListener('input',()=>{$('preset').value='custom';render();});
 for(const id of ['pvActual','localShare','startSoc','sunHours'])$(id).addEventListener('input',render);
 selectAppliance();render();
})();
