'use strict';
(() => {
 const $=id=>document.getElementById(id),form=$('battery-form'),engine=globalThis.WWSolarBattery;
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
 function render(){
  const out=$('battery-detail');out.replaceChildren();
  if(!form.checkValidity()){
   for(const id of ['count','bank','delivered'])$(id).textContent='—';
   $('battery-status').textContent='Confira os campos informados.';return;
  }
  const n=id=>$(id).value===''?NaN:Number($(id).value);
  try{
   const r=engine.calculate({monthly:n('monthly'),days:n('days'),nominal:n('nominal'),dod:n('dod')/100,batteryEfficiency:n('battery-eff')/100,inverterEfficiency:n('inverter-eff')/100,agingFactor:n('aging')});
   $('count').textContent=fmt(r.count)+' baterias';$('bank').textContent=fmt(r.nominalBank)+' kWh';$('delivered').textContent=fmt(r.delivered)+' kWh';
   $('battery-status').textContent='Resultado com as premissas informadas.';
   for(const [label,value] of [['Consumo diário',fmt(r.daily)+' kWh'],['Energia para a carga',fmt(r.loadEnergy)+' kWh'],['Necessidade antes do inversor',fmt(r.dcRequired)+' kWh'],['Energia útil antes do inversor por bateria',fmt(r.usable)+' kWh'],['Energia entregue pelo banco',fmt(r.deliveredBank)+' kWh']]){
    const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;out.append(dt,dd);
   }
  }catch(e){for(const id of ['count','bank','delivered'])$(id).textContent='—';$('battery-status').textContent=e.message;}
 }
 function selectModel(){
  const m=engine.models[$('battery-model').value],custom=m.nominal===null;
  $('custom-name-label').hidden=!custom;$('nominal').readOnly=!custom;
  $('nominal').value=custom?'':String(m.nominal);
  $('model-note').textContent=custom?'Informe a capacidade nominal da ficha técnica. Os fatores de eficiência e envelhecimento são hipóteses editáveis.':'A capacidade nominal vem do catálogo Moura. Os demais fatores são hipóteses editáveis e precisam ser confirmados para o equipamento.';
  render();
 }
 form.addEventListener('submit',e=>e.preventDefault());
 $('battery-model').addEventListener('change',selectModel);form.addEventListener('input',render);
 const systemForm=$('system-form');
 function renderSystem(){
  const fields=['panel-count','pv-kwp','inverter-min'];
  const clear=()=>{for(const id of fields)$(id).textContent='—';$('system-detail').replaceChildren();};
  if(!systemForm.checkValidity()||!form.checkValidity()){clear();$('inverter-status').textContent='Confira os campos da simulação.';return;}
  const n=id=>$(id).value===''?NaN:Number($(id).value);
  try{
   const r=engine.calculateSystem({monthly:n('monthly'),days:n('days'),watts:n('panel-watts'),sunHours:n('sun-hours'),pvYield:n('pv-yield')/100,chargeEfficiency:n('charge-eff')/100,batteryEfficiency:n('battery-eff')/100,inverterEfficiency:n('inverter-eff')/100,recoveryDays:n('recovery-days'),peakKw:n('peak-kw'),margin:n('inverter-margin'),inverterKw:n('inverter-kw')});
   $('panel-count').textContent=fmt(r.count)+' painéis';$('pv-kwp').textContent=fmt(r.installedKwp)+' kWp';$('inverter-min').textContent=fmt(r.minimumInverter)+' kW CA';
   $('inverter-status').textContent=r.inverterAdequate?'A potência nominal informada atende à demanda estimada com margem. Compatibilidade e picos ainda precisam ser verificados.':'A potência informada é inferior à demanda com margem. Avalie um inversor de maior potência.';
   const out=$('system-detail');out.replaceChildren();
   for(const [label,value] of [['Consumo diário',fmt(r.daily)+' kWh'],['Reserva a recuperar por dia',fmt(r.recoveryLoad)+' kWh'],['Energia solar necessária por dia',fmt(r.dcDaily)+' kWh'],['Potência solar antes do arredondamento',fmt(r.requiredKwp)+' kWp']]){
    const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;out.append(dt,dd);
   }
  }catch(e){clear();$('inverter-status').textContent=e.message;}
 }
 $('panel-model').addEventListener('change',()=>{
  const panel=engine.panels[$('panel-model').value],custom=panel.watts===null;
  $('panel-watts').readOnly=!custom;$('panel-watts').value=custom?'':String(panel.watts);renderSystem();
 });
 systemForm.addEventListener('submit',e=>e.preventDefault());
 systemForm.addEventListener('input',renderSystem);form.addEventListener('input',renderSystem);
 selectModel();renderSystem();
})();
