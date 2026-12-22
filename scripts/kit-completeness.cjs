'use strict';
// Exige evidência explícita na composição cadastrada.
function missingComponents(item) {
 const p=item?.payload;
 const lines=Array.isArray(p?.componentesIncluidos)?p.componentesIncluidos.filter(x=>typeof x==='string'):[];
 const mounting=lines.filter(x=>!/microinversor|\bRSD\b/i.test(x));
 const missing=[];
 if(!lines.some(x=>/\bMC\s*4\b/i.test(x)))missing.push('MC4');
 if(!lines.some(x=>/cabo.*vermelho/i.test(x))||!lines.some(x=>/cabo.*preto/i.test(x)))missing.push('cabos CC');
 if(!p?.fixacao||/sem estrutura/i.test(p.fixacao)||!mounting.some(x=>/telhado|estrutura|trilho|fixa[çc][ãa]o|gancho|prisioneiro|mesa/i.test(x)))missing.push('estrutura');
 if(!mounting.some(x=>/trilho|perfil/i.test(x)))missing.push('trilhos');
 return missing;
}
module.exports={missingComponents};
