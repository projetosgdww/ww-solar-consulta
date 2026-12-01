import test from 'node:test';
import assert from 'node:assert/strict';
import {CEARA_MUNICIPALITIES,findCearaMunicipality,municipalityIbgeId} from '../technical-analysis/ceara-municipios.mjs';
test('184 Ceará municipalities have unique 7-digit IBGE ids and official selection',()=>{
 assert.equal(CEARA_MUNICIPALITIES.length,184);
 assert.equal(new Set(CEARA_MUNICIPALITIES.map(v=>v.id)).size,184);
 assert.equal(new Set(CEARA_MUNICIPALITIES.map(v=>v.name)).size,184);
 assert.ok(CEARA_MUNICIPALITIES.every(v=>/^23[0-9]{5}$/.test(v.id)));
 assert.deepEqual(CEARA_MUNICIPALITIES.map(v=>v.name),CEARA_MUNICIPALITIES.map(v=>v.name).sort((a,b)=>a.localeCompare(b,'pt-BR')));
 assert.equal(municipalityIbgeId('Canindé'),'2302800');
 assert.equal(municipalityIbgeId('Fortaleza'),'2304400');
 assert.equal(municipalityIbgeId('Juazeiro do Norte'),'2307304');
 assert.equal(findCearaMunicipality('Sobral').name,'Sobral');
 assert.equal(findCearaMunicipality('São Gonçalo do Amarante').id,'2312403');
 assert.equal(findCearaMunicipality('Natal'),null);
 assert.equal(findCearaMunicipality('Município demonstrativo'),null);
});
