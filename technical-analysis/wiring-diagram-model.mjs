// Pure model: preliminary topology, NOT an executive wiring plan.
export function buildWiringDiagramModel(layout){
 if(!layout||!Array.isArray(layout.mppts)||layout.mppts.length<1||layout.mppts.length>32)throw Error('MPPTs inválidos');
 if(Array.isArray(layout.units)&&layout.units.length>1)throw Error('Renderize cada inversor separadamente');
 const seen=new Set(),rows=[];let modules=0,strings=0;
 for(const x of layout.mppts){
  if(!Number.isSafeInteger(x.mppt)||x.mppt<1||seen.has(x.mppt)||!Number.isSafeInteger(x.strings)||x.strings<0||x.strings>8)throw Error('MPPT inválido');
  seen.add(x.mppt);
  if(x.strings&&(!Number.isSafeInteger(x.modulesPerString)||x.modulesPerString<1))throw Error('String incompleta');
  if(x.strings?x.strings*x.modulesPerString!==x.modules:x.modules!==0)throw Error('Quantidade incompatível');
  modules+=x.modules;strings+=x.strings;
  rows.push({mppt:x.mppt,modules:x.modules,strings:Array.from({length:x.strings},(_,j)=>({number:j+1,modules:x.modulesPerString}))});
 }
 if(strings<1||modules!==layout.totalModules||strings!==layout.strings)throw Error('Arranjo não corresponde ao kit');
 return {totalModules:modules,totalStrings:strings,rows};
}
