const test=require('node:test');
const assert=require('node:assert/strict');
const K=require('../kit-builder-core.js');
const item=(id,title,categoria)=>({id,title,kind:'piece',active:true,approved:true,payload:{categoria}});
const pieces=[
  item('PAV-049','MODULO 625W N-TYPE DMEGC BIFACIAL 30MM','modulos'),
  item('PAV-043','MODULO 585W RENEPV BIFACIAL 30 MM','modulos'),
  item('PAV-036','INVERSOR SAJ AFCI MONO 3K-R5-ON-GRID 220V 1MPPT','inversores'),
  item('PAV-035','INVERSOR DEYE AFCI MONOFASICO 6K ON GRID 220V 2MPPT','inversores'),
  item('PAV-038','INVERSOR DEYE MONO 7.3KW ON GRID 220V 2MPPT','inversores'),
  item('PAV-041','INVERSOR SAJ AFCI MONO 10KW-R6 220V 3MPPT','inversores'),
  item('PAV-039','INVERSOR DEYE AFCI MONO 10.5KW ON GRID-G2 220V 2MPPT','inversores'),
  item('PAV-029','KIT FIXAÇÃO TELHA CERÂMICA COM PROLONGADOR PARA 4 MÓDULOS','estruturas'),
  item('PAV-028','KIT FIXAÇÃO TELHA FIBROCIMENTO PARAFUSO INOX MADEIRA PARA 4 MODULOS','estruturas'),
  item('PAV-032','KIT FIXAÇAO TELHA METALICA MINI-TRILHO 42CM PARA 4 MODULOS','estruturas'),
  item('PAV-024','PERFIL FIXAÇAO MODULO 27,8MMX45MMX2.36M','estruturas'),
  item('PAV-001','CABO SOLAR 4MM VERMELHO - 25MT','cabos'),
  item('PAV-002','CABO SOLAR 4MM PRETO - 25MT','cabos'),
  item('PAV-003','CABO SOLAR 6MM PRETO - 25MT','cabos'),
  item('PAV-004','CABO SOLAR 6MM VERMELHO - 25MT','cabos'),
  item('PAV-007','CONECTOR SOLAR MC4 MACHO E FEMEA COM 2 PARES','componentes')
];
const draft=(panels,extra={})=>K.compose({panels,products:pieces,...extra});
test('12 modelos técnicos exclusivos de 625 W, de 2,5 a 16,25 kWp',()=>{
  assert.equal(K.PRESETS.length,12);
  assert.deepEqual(K.PRESETS.map(x=>x.panels),[4,6,8,10,12,14,16,18,20,22,24,26]);
  assert.equal(draft(4).kwp,2.5);assert.equal(draft(26).kwp,16.25);
  assert.equal(new Set(K.PRESETS.map(x=>x.code)).size,12);
});
test('composição seleciona estrutura e não duplica perfil em telhado metálico',()=>{
  const ceramic=draft(10,{roof:'ceramica'}),fiber=draft(10,{roof:'fibrocimento'}),metal=draft(10,{roof:'metalica'});
  assert.equal(ceramic.rows.find(x=>x.sku==='PAV-029').qty,3);
  assert.equal(fiber.rows.find(x=>x.sku==='PAV-028').qty,3);
  assert.equal(metal.rows.some(x=>x.sku==='PAV-024'),false);
});
test('triagem 0,77 sugere inversor sem homologar nem publicar',()=>{
  assert.equal(draft(4).suggestedInverter.kw,3);
  assert.equal(draft(10).suggestedInverter.kw,6);
  const result=draft(26,{dcInputs:2});
  assert.equal(result.suggestedInverter,null);
  assert.equal(result.engineeringApproved,false);assert.equal(result.publicationAllowed,false);
});
test('módulo alternativo recalcula potência CC',()=>{
  const result=draft(10,{moduleSku:'PAV-043'});
  assert.equal(result.moduleWp,585);assert.equal(result.kwp,5.85);
});
test('estimativa técnica de cabos depende da quantidade de módulos',()=>{
  const a=draft(14,{dcInputs:2}),b=draft(16,{dcInputs:4});
  assert.equal(a.cableGauge,4);assert.equal(a.estimatedTotalMeters,42);
  assert.equal(a.rows.find(x=>x.sku==='PAV-001').qty,1);
  assert.equal(b.cableGauge,6);assert.equal(b.estimatedTotalMeters,48);
  assert.equal(b.rows.find(x=>x.sku==='PAV-004').qty,1);
});
test('não presume entradas CC e pacote MC4 sem dados',()=>{
  const result=draft(10);
  assert.equal(result.dcInputs,null);
  assert.equal(result.rows.find(x=>x.label.startsWith('MC4')).qty,null);
  assert.throws(()=>draft(10,{dcInputs:0}),/entradas CC/);
});
test('valida modelos, cobertura, módulo e metragem informada',()=>{
  assert.throws(()=>draft(5),/12 kits/);
  assert.throws(()=>draft(10,{roof:'solo'}),/Cobertura inválida/);
  assert.throws(()=>draft(10,{redMeters:1,blackMeters:1}),/insuficientes/);
  assert.throws(()=>draft(10,{moduleSku:'PAV-035'}),/Módulo indisponível/);
});
test('resultado técnico não contém custo, preço, margem ou lucro',()=>{
  const result=draft(10);
  for(const key of ['cost','unitCost','previewPrice','sellingPrice','margin','profit','costs'])
    assert.equal(Object.hasOwn(result,key),false,key);
  for(const row of result.rows)
    for(const key of ['cost','unitCost','subtotal','price','margin','profit'])assert.equal(Object.hasOwn(row,key),false,key);
});
