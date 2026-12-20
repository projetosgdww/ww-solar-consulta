import {autoEngineeringForKit} from './auto-engineering.mjs';
import {renderWiringSvg} from './wiring-visual.mjs';
const models={Auxsol:'ASN-30TL-G2',GoodWe:'GW30K-SDT-C30',Sungrow:'SG30CX-P2',Solplanet:'ASW30K-LT-G3'};
const brand=document.querySelector('#brand'),module=document.querySelector('#module'),result=document.querySelector('#result');
const rda=document.querySelector('#rda');
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
function render(){
 const model=models[brand.value],elite=module.value==='Elite';
 const connectionKit={id:'DEMO-'+brand.value.toUpperCase(),payload:{tipoRede:'Trifásica 380 V',
  inversor:brand.value+' | '+model+' | 2 × 30 kW | Trifásico 380 V',
  componentesIncluidos:['2 × '+brand.value+' | '+model+' | 2 × 30 kW | Trifásico 380 V']}};
 rda.replaceChildren(window.WWSolarPadraoEntrada.renderKit(document,connectionKit));
 const study=autoEngineeringForKit({payload:{placas:127,moduloWp:620,moduloFabricante:module.value,
  inversor:brand.value+' | '+model+' | 2 × 30 kW | Trifásico 380 V',
  componentesIncluidos:['127 × '+(elite?'PAINEL ELITE 620W (ET-NR66TBH620GL)':'SOLAR N PLUS 620W N-TYPE BIFACIAL FRAME DE FIBRA DE VIDRO'),
   '2 × '+brand.value+' | '+model+' | 2 × 30 kW | Trifásico 380 V']}});
 result.replaceChildren();
 if(!study?.layout?.units){result.append(element('p','Distribuição a confirmar.'));return;}
 const layout=study.layout;
 result.append(element('h2',brand.value+' · '+model),element('p',layout.status==='constraint_exceeded'
  ?'Cenário com limite excedido. Não usar como ligação aprovada.':'Distribuição preliminar para avaliação técnica.'));
 for(const unit of layout.units){
  const section=element('section',null,'ta-schematic'),viewport=element('div',null,'ta-schematic-viewport');
  section.append(element('h3','Inversor '+unit.unit+' · '+unit.layout.totalModules+' módulos'));
  viewport.append(renderWiringSvg(unit.layout,30,unit.unit));section.append(viewport);result.append(section);
 }
 for(const alert of layout.alerts)result.append(element('p',alert,'ta-tech-note'));
 if(study.moduleCandidates?.length)result.append(element('p','Para Elite, duas fichas candidatas são consideradas. Confirmar a versão fornecida.','ta-tech-note'));
}
brand.addEventListener('change',render);module.addEventListener('change',render);render();
