const test=require('node:test');
const assert=require('node:assert/strict');
const {inverterSizingPolicy:check}=require('../cliente-core.js');
const kit=(potenciaKwp,inversor,tipoRede='Monofásica 220 V',extra={})=>({potenciaKwp,inversor,tipoRede,...extra});
test('bloqueia 10,5 kW monofásico em qualquer faixa',()=>{
 for(const kwp of [7.44,12])assert.equal(check(kit(kwp,'Auxsol ASN-10.5-SL-G2 10,5 kW')).reason,'mono_10_5');
});
test('limita inversor de kits até 10 kWp a 8 kW',()=>{
 assert.equal(check(kit(7.44,'Inversor 6 kW')).ok,true);
 assert.equal(check(kit(9.92,'Inversor 8 kW')).ok,true);
 assert.equal(check(kit(9.92,'Inversor 9 kW')).reason,'acima_8');
 assert.equal(check(kit(9.92,'Inversor 12 kW','Trifásica 380 V')).reason,'acima_8');
 assert.equal(check(kit(9.92,'Inversor 7,5 kW')).reason,'abaixo_77');
});
test('considera a quantidade de microinversores e rejeita dados ausentes',()=>{
 assert.equal(check(kit(9.92,'Microinversor 2,25 kW','Monofásica 220 V',{quantidadeInversores:4})).ok,true);
 assert.equal(check(kit(9.92,'Inversor sem potência')).ok,false);
 assert.equal(check(kit(0,'Inversor 8 kW')).ok,false);
 assert.equal(check(kit(9.92,'Inversor 8 kW','')).ok,false);
});
test('preserva trifásicos fora da faixa',()=>{
 assert.equal(check(kit(16.12,'Solplanet 12 kW','Trifásica 380 V')).ok,true);
});
