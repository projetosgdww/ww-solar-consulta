import clientCore from '../cliente-core.js';
import completeness from './kit-completeness.cjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';

export const PUBLICATION_SOURCES=[
 {type:'fotus',file:'dados/fotus-candidatos-dev.json'},
 {type:'sou',file:'dados/ww-kits-sou-20261219.json'},
 {type:'soollar',file:'dados/soollar-cc-dev.json'}
];
// A mesma regra é entregue à vitrine e ao serviço de propostas.
export const DATABASE_ID_PATTERN='^(WW-FOTUS-(30-40|40-50|50-60|60-70)-(CERAMICA|SOLO)-\\d{2}|WW-CAT-[A-Za-z0-9_-]+|WW-SOO-(00[1-9]|0[1-6][0-9]|07[0-8]))$';
const fields=['potenciaKwp','faixaGeracaoKwh','geracaoMensalKwh','placas','moduloWp',
 'moduloFabricante','tipoModulo','modeloModulo','moduloModelo','moduleModel',
 'modeloModuloFabricante','moduloModeloFabricante','inversor','tipoInversor',
 'quantidadeInversores','tipoRede','fixacao','componentesIncluidos','somenteCotacao',
 'statusHomologacao','statusComercial','moduleSku','moduloSku','module_id','inverterSku','inversorSku','inverter_id'];
export function publicSnapshotGroup(body,type){
 if(!body||!Array.isArray(body.items)||body.count!==body.items.length||body.count<0||body.count>3000)
  throw Error('Snapshot público inválido');
 const items=body.items.map(p=>{
  const q=p?.payload;
  if(p?.kind!=='kit'||p.active!==true||typeof p.id!=='string'||!/^[-A-Za-z0-9_]{3,100}$/.test(p.id)||
   typeof p.title!=='string'||!Number.isFinite(p.price)||p.price<=0||!q||
   !Number.isSafeInteger(q.placas)||q.placas<1||!Number.isFinite(q.moduloWp)||q.moduloWp<=0||
   !Number.isFinite(q.potenciaKwp)||Math.abs(q.potenciaKwp-q.placas*q.moduloWp/1000)>.02||
   !q.moduloFabricante||!q.inversor||!q.tipoRede||!q.fixacao||!Array.isArray(q.componentesIncluidos)||
   !q.componentesIncluidos.length||q.componentesIncluidos.some(v=>typeof v!=='string'))
   throw Error('Kit público inválido');
  return {id:p.id,kind:'kit',title:p.title,price:p.price,active:true,approved:p.approved===true,
   payload:Object.fromEntries(fields.filter(k=>Object.hasOwn(q,k)).map(k=>[k,q[k]]))};
 });
 return {type,status:body.status,count:items.length,items};
}
export async function buildPublication(root,out){
 const groups=[];
 for(const source of PUBLICATION_SOURCES){
  const body=JSON.parse(await readFile(resolve(root,source.file),'utf8'));
  const group=publicSnapshotGroup(body,source.type);
  if(group.items.some(item=>completeness.missingComponents(item).length))throw Error('Kit com composição incompleta: '+source.type);
  group.items=group.items.filter(p=>clientCore.inverterSizingPolicy(p.payload).ok);
  group.count=group.items.length;
  if(group.count)groups.push(group);
 }
 const ids=groups.flatMap(g=>g.items.map(p=>p.id));
 if(new Set(ids).size!==ids.length)throw Error('IDs duplicados na publicação');
 const manifest={version:1,databaseIdPattern:DATABASE_ID_PATTERN,count:ids.length,groups};
 await mkdir(dirname(out),{recursive:true});
 await writeFile(out,JSON.stringify(manifest)+'\n');
 return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 await buildPublication(process.cwd(),resolve(process.argv[2]||'dist-cliente-dev/dados/catalogo-publicacao-v1.json'));
