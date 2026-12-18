import {isStructureKitDescription} from './structure-engineering.mjs';

// Composições originais da Fotus, capturadas em 15/11/2026.
const compositions = new Map([
 ['FOTUS-3600-DEYE-3', {capture:'140437', stringBox:true}],
 ['FOTUS-3600-AUXSOL-3', {capture:'140519', stringBox:true}],
 ['FOTUS-3600-DEYE-5', {capture:'140532'}],
 ['FOTUS-3600-AUXSOL-5', {capture:'140548'}],
 ['FOTUS-3600-SOLPLANET-5', {capture:'140602'}],
 ['FOTUS-3600-GOODWE-3P3', {capture:'140619', stringBox:true}],
 ['FOTUS-3600-SOLIS-3', {capture:'140638', stringBox:true}],
 ['FOTUS-3600-GOODWE-5', {capture:'140656'}],
 ['FOTUS-3600-SOLIS-5', {capture:'140706'}],
 ['FOTUS-3600-ROCKCORE-2P5X2', {capture:'140812', microMount:true}],
 ['FOTUS-3600-DEYE-2P25X2', {capture:'140832', microMount:true}],
 ['FOTUS-3600-TSUN-2P25X2', {capture:'140852', microMount:true}]
]);
const genericFixation = 'Fixação para telhado cerâmico';
const structure = '2 × kit telhado cerâmico CCM, fixação lateral para 4 módulos (4,8 m)';
const rail = '6 × trilho de alumínio CCM de 2,40 m, fixação lateral';

export function restoreFotusComposition(row) {
 const evidence = compositions.get(row?.id);
 const p = row?.payload;
 if (!evidence || p?.placas !== 6 || p.moduloWp !== 600 || p.fixacao !== 'telhado cerâmico') return {row};
 const lines = p.componentesIncluidos;
 if (!Array.isArray(lines) || !lines.includes(genericFixation) ||
     lines.some(line => {
      const entry = typeof line === 'string' && line.trim().match(/^\d+\s*(?:[×xX]\s*)?(.+)$/);
      return entry && isStructureKitDescription(entry[1].trim());
     })) return {row};

 const hasRails = lines.some(line => /^\s*\d+\s*(?:[×xX]\s*)?trilhos?\b/i.test(line));
 const updated = lines.map(line => {
  if (line === genericFixation) return structure;
  if (line === 'Perfis de alumínio' && !hasRails) return rail;
  return line;
 });
 if (evidence.stringBox && !updated.some(line => /\bstring\s+box\b/i.test(line))) {
  updated.push('1 × string box Embrastec 1E/1S');
 }
 if (evidence.microMount && !updated.some(line => /fixa[cç][aã]o.*(?:microinversor|RSD)/i.test(line))) {
  updated.push('2 × kit de fixação para microinversor e RSD CCM / Sunfix');
 }
 const source = 'Composição Fotus de 15/11/2026 · captura '+evidence.capture;
 return {row:{...row,payload:{...p,componentesIncluidos:updated}},source};
}
