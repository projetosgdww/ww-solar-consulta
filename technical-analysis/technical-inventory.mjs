// References transcribed from the existing inventory, not engineering approval.
const source='docs/inventario-datasheets-variantes-2026-11-13.md';
const entries=[
 ['PAV-044','module','ZNSHINE',null,600,{imp:15.55,isc:16.43,vmp:38.60,voc:45.80},'pending_exact_model'],
 ['PAV-049','module','DMEGC',null,625,{imp:15.25,isc:16.17,vmp:41.05,voc:49.29},'pending_exact_model'],
 ['PAV-054','module','DMEGC',null,710,{imp:17.45,isc:18.52,vmp:40.76,voc:48.82},'pending_exact_model'],
 ['PAV-034','inverter','Deye','SUN-S225G4-EU-Q0',2.25,{maxDcV:60,startupV:20,mpptMinV:25,mpptMaxV:55,mppts:2,maxStringImp:16,maxStringIsc:24},'pending_variant'],
 ['PAV-036','inverter','SAJ','R5-3K-S1-15',3,{maxDcV:500,startupV:50,mpptMinV:50,mpptMaxV:450,mppts:1,maxImp:[15],maxIsc:[18],maxDcW:null},'conflicting_document_versions'],
 ['PAV-037','inverter','SAJ','R5-6K-S2-15',6,{maxDcV:600,startupV:100,mpptMinV:90,mpptMaxV:550,mppts:2,maxImp:[15,15],maxIsc:[18,18],maxDcW:10200},'pending_variant','SAJ SOO-665286 · p. 3, coluna 6 kW'],
 ['PAV-038','inverter','Deye','SUN-7.3K-G05P1-EU-CM2',7.3,{},'pending_variant'],
 ['PAV-040','inverter','SAJ','R5-7.3K-S2-15',7.3,{maxDcV:600,startupV:100,mpptMinV:90,mpptMaxV:550,mppts:2,maxImp:[30,15],maxIsc:[36,18],maxDcW:15000},'pending_variant','SAJ SOO-657996 · p. 1, coluna 7,3 kW'],
 ['PAV-057','inverter','SAJ','R6-15K-T2-32',15,{maxDcV:1100,startupV:200,mpptMinV:180,mpptMaxV:1000,mppts:2,maxImp:[32,32],maxIsc:[38.4,38.4],maxDcW:30000},'pending_variant']
];
export function technicalInventory(){return entries.map(([sku,kind,manufacturer,model,power,specs,status,entrySource=source])=>structuredClone({sku,kind,manufacturer,model,power,specs,status,source:entrySource,verified:false}));}
export function lookupTechnicalSku(sku){return technicalInventory().find(x=>x.sku===sku)||null;}
