import {readFileSync} from 'node:fs';
import {autoEngineeringForKit} from '../technical-analysis/auto-engineering.mjs';
import {analyzeKitStructure} from '../technical-analysis/structure-engineering.mjs';

// Recebe uma exportação JSON de kits públicos. Não altera o catálogo.
const path=process.argv[2];
if(!path)throw Error('Informe o caminho do JSON de kits.');
const kits=JSON.parse(readFileSync(path,'utf8'));
if(!Array.isArray(kits))throw Error('A exportação deve conter uma lista de kits.');
const rows=kits.map(kit=>{
 const e=autoEngineeringForKit(kit),s=analyzeKitStructure(kit);
 return {id:kit.id,code:kit.wwCode,electrical:e?.status||'needs_configuration',
  electricalNotes:[...(e?.layout?.alerts||[]),...(e?.microLayout?.alerts||[]),
   ...[e?.inverter?.configurationNote,e?.inverter?.currentScopeNote,e?.reason].filter(Boolean)],
  structureCapacity:s?.nominalStatus||'unknown',
  structureDimensions:s?.withinNominalEnvelope===true?'within_reference':
   s?.withinNominalEnvelope===false?'outside_reference':'unknown',
  structureReference:s?.reference?.document||null};
});
const tally=key=>rows.reduce((acc,row)=>(acc[row[key]]=(acc[row[key]]||0)+1,acc),{});
process.stdout.write(JSON.stringify({total:rows.length,electrical:tally('electrical'),
 structureCapacity:tally('structureCapacity'),structureDimensions:tally('structureDimensions'),kits:rows},null,2)+'\n');
