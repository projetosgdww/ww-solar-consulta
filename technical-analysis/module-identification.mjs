// Preserve the source of any model code and flag descriptions that fit several variants.
const clean=x=>typeof x==='string'?x.trim().replace(/\s+/g,' '):'';
const candidates=['modeloModulo','moduloModelo','moduleModel','modeloModuloFabricante','moduloModeloFabricante'];
function textOf(p){return Array.isArray(p.componentesIncluidos)?p.componentesIncluidos.filter(x=>typeof x==='string').join(' · '):'';}
export function resolveModuleModel(payload){
 const p=payload&&typeof payload==='object'?payload:{};
 const manufacturer=clean(p.moduloFabricante),wp=Number(p.moduloWp),components=textOf(p);
 const type=clean(p.tipoModulo);
 for(const key of candidates){const v=clean(p[key]);if(v&&v.length<=160)return {model:v,code:v,confidence:'declared',source:'Código informado no cadastro ('+key+'); validar contra a ficha do lote.',url:null};}
 // A full printed factory code is stronger evidence than wattage or module family.
 const printed=components.match(/\b(?:HSM-ND66-GR(?:605|610|615|620|625|630)?|PU\d{3}[A-Z0-9-]{5,18}|SP-N\d{1,3}[A-Z]?\/[A-Z0-9-]{4,18}|ET-NR66TBH\d{3}GL)\b/i);
 if(printed){
  const raw=printed[0].toUpperCase();
  const code=/^HSM-ND66-GR$/.test(raw)&&Number.isFinite(wp)?raw+wp:raw;
  return {model:code,code,confidence:'description',source:'Código identificado na composição; documento e variante ainda precisam ser conferidos.',url:null};
 }
 const combined=(manufacturer+' '+type+' '+components);
 const solar=/\bSOLAR\s+N\s+PLUS\b/i.test(combined)&&wp===620&&/\b(?:fibra\s*de\s*vidro|comp[oó]sito)\b/i.test(components);
 if(solar)return {model:'SP-N16B/132HG620W',code:'SP-N16B/132HG620W',confidence:'associated',source:'Datasheet Solar N Plus V4.1 associado por descrição; conferir modelo fornecido.',url:null};
 if(/^RONMA(?:\s+SOLAR)?$/i.test(manufacturer)&&wp===620&&/\bbifacial\b/i.test(combined)&&/comp[oó]sito/i.test(combined))
  return {model:'RM-620W-182R/132TB',code:'RM-620W-182R/132TB',confidence:'associated',
   source:'Ficha Ronma SKYMAX de moldura compósita associada pela descrição. Confirmar a etiqueta do lote.',
   url:'https://prod-platform-api.s3.amazonaws.com/components/697a6ae933ae29bbc92559c9/DATASHEET%20-%20IMO00303%20-%20RM620W-182R132TB.pdf'};
 const pulling=/\bPULLING(?:\s+ENERGY)?\b/i.test(manufacturer);
 const bifacial=/\bbifacial\b/i.test(combined)&&!/\bmonofacial\b/i.test(combined);
 // The supplied 2.40 kWp composition specifies 72 full cells (72×2 half cells)
 // and a fiberglass frame. Of the supplied 600 W fiberglass datasheets, only
 // 860006158 has that cell count; 860006157 specifies 66×2 half cells.
 const moduleLines=(Array.isArray(p.componentesIncluidos)?p.componentesIncluidos:[]).filter(line=>
  typeof line==='string'&&/^\s*(?:\d+\s*[×x]?\s*)?(?:m[oó]dulos?|pain[eé]is?)\b/i.test(line));
 const moduleDescription=[type,...moduleLines].join(' ');
 if(pulling&&wp===600&&bifacial&&Number(p.placas)===4&&Number(p.potenciaKwp)===2.4&&
  /\b72\s*(?:c[eé]lulas|cells)\b/i.test(moduleDescription)&&
  /\b(?:fibra\s+de\s+vidro|fiberglass)\b/i.test(moduleDescription)&&
  !/\balum[ií]nio\b/i.test(moduleDescription))
  return {model:'PU600DNM101',code:'PU600DNM101',confidence:'associated',
   source:'Ficha Pulling Energy 860006158, p. 2: 600 W bifacial, moldura de fibra de vidro, 72×2 meias células e eficiência de 23,23%. Associação pela composição do kit; confirmar a ficha do lote fornecido.',url:null};
 if(pulling&&wp===630&&bifacial){
  const specs=[type,...moduleLines].join(' ');
  if(/\bfibra\s+de\s+vidro\b/i.test(specs)&&!/alum[ií]nio/i.test(specs)&&/\b23[.,]3\s*%/.test(specs))
   return {model:'PU630DNG12R',code:'PU630DNG12R',confidence:'associated',
    source:'Ficha Pulling Energy 860006159, p. 2. Associação por descrição: bifacial, moldura de fibra de vidro e eficiência de 23,3%. Confirmar o código do lote.',url:null};
 }
 if(pulling&&((wp===600&&bifacial)||wp===630)){
  const source=wp===600
   ?'PU600DNM101 tem fichas com molduras, dimensões e valores elétricos distintos. PU600DNM102 é outra variante de 600 W bifacial. Conferir etiqueta, código do fornecedor e revisão da ficha.'
   :'As fichas de 630 W incluem PU630DNG12R (bifacial, fibra de vidro) e PU630SNM102 (monofacial, alumínio). Conferir etiqueta, código do fornecedor e revisão da ficha.';
  return {model:'Pulling Energy '+wp+' W (referência comercial — código pendente)',code:null,
   confidence:'commercial',source,url:null};
 }
 if(manufacturer&&Number.isFinite(wp)&&wp>0){
  // This is a usable *commercial description*, NOT a factory model identifier.
  const display=type||wp+' W';
  return {model:display.slice(0,105)+' (referência comercial — código pendente)',code:null,confidence:'commercial',
   source:'Descrição comercial importada do kit. Código do fabricante e datasheet exato não identificados.',url:null};
 }
 return {model:'',code:null,confidence:'missing',source:'Fabricante, potência ou identificação do módulo não disponíveis.',url:null};
}
