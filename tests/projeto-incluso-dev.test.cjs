const test=require('node:test');
const assert=require('node:assert/strict');
const C=require(require('node:path').join(process.env.WW_PROJECT_PREVIEW_DIR||'..','cliente-core.js'));
const kit=(inversor,componentesIncluidos=[],price=10000)=>({
  id:'WW-TESTE',kind:'kit',active:true,approved:true,price,
  payload:{inversor,componentesIncluidos}
});
const projects=C.PROJECT_TIERS.map(t=>({
  id:t.id,kind:'piece',active:true,approved:true,price:t.price,
  payload:{categoria:'projetos'}
}));
test('usa a soma da potência CA dos inversores e confere a quantidade',()=>{
  assert.equal(C.inverterAcKw(kit('30 kW',['2 × INVERSOR AUXSOL 30KW'])),60);
  assert.equal(C.inverterAcKw(kit('1 × INVERSOR 7,3 kW',['1 × INVERSOR 7.3KW'])),7.3);
  assert.equal(C.inverterAcKw(kit('2 × INVERSOR 30 kW',['1 × INVERSOR 30 kW'])),null);
  assert.equal(C.inverterAcKw(kit('INVERSOR 30 kW')),null);
  assert.equal(C.inverterAcKw(kit('1 × INVERSOR 30 kW / 20 kW')),null);
  assert.equal(C.inverterAcKw(kit('Microinversor Deye S2.25K-G4 220 V',['1 × Microinversor Deye S2.25K-G4 220 V'])),2.25);
  assert.equal(C.inverterAcKw(kit('Inversor SAJ 7.3K-R5 mono 220 V',['2 × Inversor SAJ 7.3K-R5 mono 220 V'])),14.6);
  assert.equal(C.inverterAcKw(kit('1 × GoodWe GW50K-SDT-C30')),50);
});
test('faixas usam limites CA e somam o preço do projeto uma vez',()=>{
  for(const [kw,fee] of [[3,300],[3.01,400],[9.99,400],[10,500],[20,600],[30,700],[40,800],[50,900],[60,900]]){
    const p=kit('1 × INVERSOR '+kw+' kW');
    const result=C.applyProjectBundlesPreview([p,...projects])[0];
    assert.equal(result.price,10000+fee);
    assert.equal(result.projectBundlePreview.projectPrice,fee);
    assert.equal(p.price,10000);
  }
});
test('preço vem do cadastro ativo e aprovado, sem inventar valores',()=>{
  const p=kit('2 × INVERSOR 30 kW');
  const altered=projects.map(x=>x.id==='PRJ-B-060'?{...x,price:950}:x);
  assert.equal(C.applyProjectBundlesPreview([p,...altered])[0].price,10950);
  const unavailable=altered.map(x=>({...x,approved:false}));
  assert.equal(C.applyProjectBundlesPreview([p,...unavailable])[0].projectBundlePreview.status,'quote');
  assert.equal(C.applyProjectBundlesPreview([kit('3 × INVERSOR 30 kW'),...projects])[0].projectBundlePreview.status,'quote');
});
test('quantidades do carrinho multiplicam o preço completo',()=>{
  const bundled=C.applyProjectBundlesPreview([kit('2 × INVERSOR 30 kW'),...projects])[0];
  assert.equal(C.sumCart([{id:bundled.id,qty:2}],[bundled]).cents,2180000);
});
