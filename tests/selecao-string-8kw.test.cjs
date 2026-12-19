const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('seleção Fotus respeita inversor string único até 8 kW e permite soma de micros',()=>{
 const data=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));
 let string=0,micro=0,acimaOitoMicro=0;
 for(const item of data.items){
  const p=item.payload,label=p.inversor;
  const lines=p.componentesIncluidos.filter(s=>/^\d+\s*[×x]\s*/i.test(s));
  const inv=lines.filter(s=>/^\d+\s*[×x]\s*(?:MICRO\s*INVERSOR|INVERSOR)\b/i.test(s)||s.replace(/^\d+\s*[×x]\s*/i,'').trim()===label.trim());
  assert.equal(inv.length,1,item.id);
  const qty=Number(inv[0].match(/^\d+/)[0]);
  const rate=label.match(/\b(?:GW\s*)?(\d+(?:[.,]\d+)?)\s*KW\b/i);
  assert.ok(rate,item.id);
  const kw=Number(rate[1].replace(',','.'));
  const isMicro=/MICRO\s*INVERSOR|MLPE|TSUNESS.*TSOL-MX/i.test(label);
  assert.ok(p.potenciaKwp>0&&p.potenciaKwp<=10,item.id);
  assert.ok(qty*kw+1e-8>=p.potenciaKwp*.77,item.id);
  if(isMicro){micro++;if(qty*kw>8)acimaOitoMicro++;}
  else{string++;assert.equal(qty,1,item.id);assert.ok(kw<=8,item.id);}
 }
 assert.deepEqual({string,micro,acimaOitoMicro},{string:1225,micro:408,acimaOitoMicro:128});
});
