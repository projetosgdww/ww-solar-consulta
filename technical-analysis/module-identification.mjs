// Model resolution is read-only and preserves provenance. A registry candidate is not
// confirmation of the physical module supplied with a particular kit.
const clean=x=>typeof x==='string'?x.trim().replace(/\s+/g,' '):'';
const candidates=['modeloModulo','moduloModelo','moduleModel','modeloModuloFabricante','moduloModeloFabricante'];
const EXTERNAL_600='https://registro.inmetro.gov.br/consulta/detalhe.aspx?NumeroRegistro=006352%2F2026&pag=1';
function textOf(p){return Array.isArray(p.componentesIncluidos)?p.componentesIncluidos.filter(x=>typeof x==='string').join(' · '):'';}
export function resolveModuleModel(payload){
 const p=payload&&typeof payload==='object'?payload:{};
 const manufacturer=clean(p.moduloFabricante),wp=Number(p.moduloWp),components=textOf(p);
 const type=clean(p.tipoModulo);
 for(const key of candidates){const v=clean(p[key]);if(v&&v.length<=160)return {model:v,code:v,confidence:'declared',source:'Código informado no cadastro ('+key+'); validar contra a ficha do lote.',url:null};}
 // A full printed factory code is stronger evidence than wattage or module family.
 const printed=components.match(/\b(?:PU\d{3}[A-Z0-9-]{5,18}|SP-N\d{1,3}[A-Z]?\/[A-Z0-9-]{4,18})\b/i);
 if(printed)return {model:printed[0].toUpperCase(),code:printed[0].toUpperCase(),confidence:'description',source:'Código identificado na composição; documento e variante ainda precisam ser conferidos.',url:null};
 const combined=(manufacturer+' '+type+' '+components);
 const solar=/\bSOLAR\s+N\s+PLUS\b/i.test(combined)&&wp===620&&/\b(?:fibra\s*de\s*vidro|comp[oó]sito)\b/i.test(components);
 if(solar)return {model:'SP-N16B/132HG620W',code:'SP-N16B/132HG620W',confidence:'associated',source:'Datasheet Solar N Plus V4.1 associado por descrição; conferir modelo fornecido.',url:null};
 const pulling=/\bPULLING(?:\s+ENERGY)?\b/i.test(manufacturer)&&wp===600;
 const bifacial=/\bbifacial\b/i.test(combined)&&!/\bmonofacial\b/i.test(combined);
 if(pulling&&bifacial){
  return {model:'PU600DNM101 (candidato — confirmar versão)',code:'PU600DNM101',confidence:'candidate',
   source:'Registro Inmetro 006352/2026, Fotus/Pulling 600 W bifacial. Outro registro do mesmo código possui dimensões diferentes; confirmar etiqueta/SKU e datasheet.',
   url:EXTERNAL_600};
 }
 if(manufacturer&&Number.isFinite(wp)&&wp>0){
  // This is a usable *commercial description*, NOT a factory model identifier.
  const display=type||wp+' W';
  return {model:display.slice(0,105)+' (referência comercial — código pendente)',code:null,confidence:'commercial',
   source:'Descrição comercial importada do kit. Código do fabricante e datasheet exato não identificados.',url:null};
 }
 return {model:'',code:null,confidence:'missing',source:'Fabricante, potência ou identificação do módulo não disponíveis.',url:null};
}
