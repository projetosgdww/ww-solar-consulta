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
  $('nominal-hint').textContent=custom?'Informe a capacidade nominal da ficha técnica':'Fixa para o modelo selecionado';
  $('model-note').textContent=custom?'Informe a capacidade nominal da ficha técnica. Os fatores de eficiência e envelhecimento são hipóteses editáveis.':'A capacidade nominal vem do catálogo Moura. Os demais fatores são hipóteses editáveis e precisam ser confirmados para o equipamento.';
  render();
 }
 form.addEventListener('submit',e=>e.preventDefault());
 $('battery-model').addEventListener('change',selectModel);form.addEventListener('input',render);
 selectModel();
})();

