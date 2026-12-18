// Offline regression audit. Pass a catalog snapshot path as the first argument.
import {readFile} from 'node:fs/promises';
import {reviewImportedKit,technicalKitIssue} from '../technical-analysis/catalog-import.mjs';
import {prepareQuote,prepareProposal} from '../technical-analysis/quote-core.mjs';
import {renderProposal} from '../technical-analysis/single-quote-demo.mjs';
import {buildWiringDiagramModel} from '../technical-analysis/wiring-diagram-model.mjs';
if(!process.argv[2])throw Error('Informe o caminho do snapshot.');
const rows=JSON.parse(await readFile(process.argv[2],'utf8')).items;
const element=tag=>({tag,children:[],attrs:{},style:{},classList:{add(){}},
 append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},
 setAttribute(k,v){this.attrs[k]=String(v);},addEventListener(){},
 get childElementCount(){return this.children.length;}});
globalThis.document={createElement:element,createElementNS:(_,tag)=>element(tag)};
const walk=node=>[node,...node.children.flatMap(walk)];
const counts={},issues=[],seen=new Set();
const bump=k=>counts[k]=(counts[k]||0)+1;
for(const original of rows){
 try{
  if(seen.has(original.id))throw Error('ID duplicado');
  seen.add(original.id);
  // Simulate the already-authorized catalog import without modifying the snapshot.
  const row={...original,active:true,approved:true};
  const review=reviewImportedKit(row),e=review.engineering,p=row.payload;
  bump('status:'+e?.status);
  bump('structure:'+review.structureAnalysis?.nominalStatus);
  const remaining=review.structureAnalysis?.remainingPositions;
  if(remaining===0)bump('structure:exact');
  if(remaining>0)bump('structure:unusedPositions');
  const issue=technicalKitIssue(review);
  if(issue)bump('technicalReview');
  if(e?.layout){
   const layouts=e.layout.units?.map(u=>u.layout)??[e.layout];
   let modules=0;
   for(const layout of layouts){const d=buildWiringDiagramModel(layout);modules+=d.totalModules;}
   if(modules!==p.placas)throw Error('Módulos do diagrama divergentes');
   for(const m of e.layout.mppts)if(m.strings&&(m.impTotal>(m.maxImp??Infinity)||m.iscTotal>(m.maxIsc??Infinity))&&e.status==='preliminary_unvalidated')throw Error('Corrente acima do limite sem alerta');
  }
  if(e?.microLayout){
   const m=e.microLayout;
   if(m.units.reduce((n,u)=>n+u.modules,0)+m.unassignedModules!==p.placas)throw Error('Ocupação micro divergente');
  }
  const d={...review.suggestions,customerName:'Cliente de teste',municipality:'Canindé',state:'CE',
   year:2026,pr:.77,useMunicipalIrradiance:true,quoteMode:'catalog',sourceKitId:row.id,
   catalogPriceCents:review.priceCents,catalogQuoteOnly:review.quoteOnly,
   structureCount:review.suggestions.structureCount||0,protectionCount:review.suggestions.protectionCount||0,
   reviewedComposition:review.lines};
  // Match the administrative form's labels for unidentified suppliers.
  d.structureManufacturer=d.structureManufacturer||'Fabricante não identificado';
  d.structureModel=d.structureModel||'Modelo de fixação não identificado';
  d.protectionManufacturer=d.protectionManufacturer||'Fabricante a confirmar';
  d.protectionModel=d.protectionModel||'Modelo a confirmar';
  const quote=prepareQuote(d),proposal=prepareProposal(d,quote,e,review.structureAnalysis,review.connectionKit);
  proposal.publication='official_pilot';proposal.technicalReview={issue};
  const root=element('main');renderProposal(root,proposal,false);
  const nodes=walk(root),text=nodes.map(n=>n.textContent||'').join(' ');
  if(/\[object Object\]|\bNaN\b|\bInfinity\b|\bundefined\b/.test(text))throw Error('Texto inválido na proposta');
  for(const id of ['ta-summary','ta-energy','ta-equipment','ta-electrical','ta-structure','ta-security','ta-technical','ta-conclusion'])
   if(!nodes.some(n=>n.id===id))throw Error('Seção ausente: '+id);
  if(!nodes.some(n=>n.tag==='svg'&&/módulos|Entradas individuais/.test(n.attrs['aria-label']||'')))throw Error('Diagrama ausente');
  bump('rendered');
 }catch(e){issues.push({id:original.id,error:e.message});}
}
console.log(JSON.stringify({total:rows.length,counts,issueCount:issues.length,issues:issues.slice(0,30)},null,2));
if(issues.length)process.exitCode=1;
