'use strict';
(() => {
 const $=id=>document.getElementById(id),engine=globalThis.WWSolarHybrid,form=$('hybrid-form');
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:3});
 const duration=h=>!Number.isFinite(h)?'Sem excedente':Math.round(h*60)<1?'0 min':Math.floor(Math.round(h*60)/60)+'h'+String(Math.round(h*60)%60).padStart(2,'0');
 const fields=['pv','battery','inverter','chargeLimit','dischargeLimit','dod','dischargeEff','inverterEff','chargeEff','aging','startSoc','targetSoc','pvActual','localShare','sunHours'];
 const percent=new Set(['dod','dischargeEff','inverterEff','chargeEff','startSoc','targetSoc','localShare']);
 function row(label,control){const l=document.createElement('label');l.append(document.createTextNode(label),control);return l;}
 function addLoad(key='custom'){
  const box=document.createElement('div');box.className='load';
  const select=document.createElement('select');
  for(const [id,a] of Object.entries(engine.appliances)){const o=document.createElement('option');o.value=id;o.textContent=a.name;select.append(o);}select.value=key;
  const name=document.createElement('input');name.placeholder='Nome do equipamento';name.maxLength=80;name.hidden=key!=='custom';
  const group=document.createElement('div');group.className='load-fields';
  const make=(v,min,max,step)=>{const i=document.createElement('input');i.type='number';i.min=min;i.max=max;i.step=step;i.value=v;i.required=true;return i;};
  const watts=make(engine.appliances[key].watts,0,1000000,'any'),qty=make(1,1,10000,1),hours=make(8,0,24,'any');
  group.append(row('Potência (W)',watts),row('Quantidade',qty),row('Horas de uso',hours));
  const remove=document.createElement('button');remove.type='button';remove.textContent='Remover';
  remove.addEventListener('click',()=>{box.remove();render();});
  select.addEventListener('change',()=>{watts.value=engine.appliances[select.value].watts;name.hidden=select.value!=='custom';render();});
  box.append(row('Equipamento',select),name,group,remove);$('loads').append(box);render();
 }
 function list(id,items){const el=$(id);el.replaceChildren();for(const [k,v] of items){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;el.append(dt,dd);}}
 function render(){
  const clear=msg=>{for(const id of ['hours','charge-time'])$(id).textContent='—';for(const id of ['night','day'])$(id).replaceChildren();$('status').textContent=msg;$('charge-status').textContent='';};
  if(!form.checkValidity()){clear('Confira os campos informados.');return;}
  const x={};for(const id of fields){const n=$(id).value===''?NaN:Number($(id).value);x[id]=percent.has(id)?n/100:n;}
  x.loads=[...$('loads').children].map(b=>{const a=b.querySelectorAll('input[type=number]');return {watts:Number(a[0].value),qty:Number(a[1].value),hours:Number(a[2].value)};});
  try{
   const r=engine.calculate(x);
   $('hours').textContent=r.powerOk?duration(r.hours):'Potência insuficiente';
   $('status').textContent=!r.powerOk?'A potência simultânea supera o limite estimado.':r.energyOk?'Energia estimada suficiente para o uso informado.':'Energia estimada insuficiente para o uso informado.';
   list('night',[['Potência simultânea',fmt(r.power)+' kW'],['Energia solicitada',fmt(r.energy)+' kWh'],['Energia útil estimada CA',fmt(r.usableAc)+' kWh'],['Baterias estimadas por energia',String(r.requiredBatteries)],['Limite de potência estimado',fmt(r.availablePower)+' kW']]);
   $('charge-time').textContent=duration(r.chargeHours);
   $('charge-status').textContent=r.targetReached?'A meta pode ser atingida no período informado.':'O excedente no período informado é insuficiente para a meta.';
   list('day',[['Consumo local',fmt(r.local)+' kW'],['Excedente solar',fmt(r.surplus)+' kW'],['Potência para carga',fmt(r.chargeInput)+' kW'],['Energia a armazenar',fmt(r.needed)+' kWh'],['Energia armazenada no período',fmt(r.stored)+' kWh'],['Excedente potencial para rede',fmt(r.exportEnergy)+' kWh']]);
  }catch(e){clear(e.message);}
 }
 const params=new URLSearchParams(location.search);
 const incoming=engine.kitPreset(Object.fromEntries(['pv','battery','inverter','chargeLimit','dischargeLimit'].map(k=>[k,params.has(k)?Number(params.get(k)):NaN])));
 if(incoming){$('preset').value='custom';for(const [k,v] of Object.entries(incoming))$(k).value=v;}
 $('preset').addEventListener('change',()=>{const p=engine.presets[$('preset').value];if(p.pv)for(const id of ['pv','battery','inverter','chargeLimit','dischargeLimit'])$(id).value=p[id];render();});
 for(const id of ['pv','battery','inverter','chargeLimit','dischargeLimit'])$(id).addEventListener('input',()=>{$('preset').value='custom';});
 form.addEventListener('input',render);form.addEventListener('submit',e=>e.preventDefault());
 $('add-load').addEventListener('click',()=>addLoad());addLoad('ac9');
})();
