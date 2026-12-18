// WW Solar — regras comerciais puras, sem credenciais ou efeitos colaterais.
(function (root, factory) {
  const api=factory();
  if (typeof module === 'object' && module.exports) module.exports=api;
  else root.WWSolarClienteCore=api;
})(typeof globalThis==='undefined'?this:globalThis,function(){
  'use strict';
  function quantity(value) {
    const n=Number(value);
    if (!Number.isInteger(n)||n<1||n>99) throw Error('Quantidade inválida');
    return n;
  }
  function money(value) {
    const n=Number(value);
    if (!Number.isFinite(n)||n<0) throw Error('Preço inválido');
    return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
  }
  function sumCart(lines,catalog) {
    const byId=new Map(catalog.filter(p=>p&&p.active===true&&
      (p.approved===true||p.payload?.statusHomologacao==='CANDIDATO_STC'))
      .map(p=>[String(p.id),p]));
    const selected=[];
    let cents=0;
    for(const item of lines){
      const id=String(item.id);
      const qty=quantity(item.qty);
      const product=byId.get(id);
      if(!product) throw Error('Produto indisponível: '+id);
      const price=Number(product.price);
      if (!Number.isFinite(price)||price<=0) throw Error('Preço pendente: '+id);
      const unit=Math.round(price*100);
      if (Math.abs(unit/100-price)>0.001) throw Error('Preço inválido: '+id);
      cents +=unit*qty;
      selected.push({id,title:String(product.title),qty,unit,amount:unit*qty});
    }
    return {selected, cents};
  }
  // Valores do serviço de projeto informados pelo proprietário (13/11/2026).
  // A TRT não integra estes preços e é paga separadamente pelo contratante.
  const PROJECT_TIERS=Object.freeze([
    Object.freeze({upTo:3,id:'PRJ-B-003',price:300}),
    Object.freeze({upTo:10,id:'PRJ-B-010',price:400}),
    Object.freeze({upTo:20,id:'PRJ-B-020',price:500}),
    Object.freeze({upTo:30,id:'PRJ-B-030',price:600}),
    Object.freeze({upTo:40,id:'PRJ-B-040',price:700}),
    Object.freeze({upTo:50,id:'PRJ-B-050',price:800}),
    Object.freeze({upTo:60,id:'PRJ-B-060',price:900})
  ]);
  function projectForKwp(kwp) {
    const n=Number(kwp);
    if(!Number.isFinite(n)||n<=0)return null;
    if(n<=3)return PROJECT_TIERS[0];
    // Faixas do material: menos de 10, 10 a 20, 20 a 30...
    for(let i=1;i<PROJECT_TIERS.length;i++)
      if(i===PROJECT_TIERS.length-1?n<=PROJECT_TIERS[i].upTo:n<PROJECT_TIERS[i].upTo)
        return PROJECT_TIERS[i];
    return null;
  }
  // Regra comercial WW Solar: kWp instalado × 128 = kWh/mês estimados.
  // Nunca tratar estimativa como produção garantida.
  const GENERATION_FACTOR=128;
  function kitKwp(p) {
    const x=p?.payload||{};
    const kwp=Number(x.potenciaKwp);
    if(Number.isFinite(kwp)&&kwp>0&&kwp<=100)return kwp;
    const panels=Number(x.placas),wp=Number(x.moduloWp);
    if(Number.isInteger(panels)&&panels>0&&Number.isFinite(wp)&&wp>0)
      return panels*wp/1000;
    return null;
  }
  function estimatedGeneration(p) {
    const kwp=kitKwp(p);
    return kwp===null?null:Math.round(kwp*GENERATION_FACTOR*100)/100;
  }
  const AREA_PER_MODULE_M2=2.69;
  const AREA_DISCLAIMER='Estimativa de referência. Não substitui vistoria ou avaliação técnica. A área necessária pode variar conforme as dimensões dos módulos, o layout, o telhado e os afastamentos da instalação.';
  function estimatedArea(moduleCount) {
    if(typeof moduleCount!=='number'||!Number.isSafeInteger(moduleCount)||moduleCount<1)return null;
    const tenths=Math.floor((moduleCount*269+5)/10);
    const areaM2=tenths/10;
    const formatted=areaM2.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
    return {moduleCount,areaM2,formatted,label:'Área estimada: aproximadamente '+formatted+' m²',disclaimer:AREA_DISCLAIMER};
  }
  // Rótulos públicos de comparação extraídos somente dos campos técnicos allowlisted.
  // Nenhuma conclusão de compatibilidade, potência CA ou condição comercial é inferida.
  function kitCardIdentity(kit) {
    const payload=kit&&kit.payload&&typeof kit.payload==='object'?kit.payload:{};
    const moduleCount=Number(payload.placas),moduleWp=Number(payload.moduloWp);
    const moduleBrand=typeof payload.moduloFabricante==='string'?payload.moduloFabricante.trim():'';
    const modules=Number.isFinite(moduleCount)&&Number.isInteger(moduleCount)&&moduleCount>0&&
      Number.isFinite(moduleWp)&&moduleWp>0
      ?`${moduleCount} × ${moduleWp} Wp${moduleBrand?' · '+moduleBrand:''}`
      :'Composição dos módulos a confirmar';
    const inverterText=typeof payload.inversor==='string'?payload.inversor.trim():'';
    const parts=inverterText.split(/\s*\|\s*/).filter(Boolean);
    const manufacturer=parts[0]||'';
    const model=parts.slice(1).find(part=>/[A-Za-z]/.test(part)&&/\d/.test(part)&&
      !/^\d+(?:[.,]\d+)?\s*KW$/i.test(part)&&
      !/^(?:MONOF[AÁ]SICO|BIF[AÁ]SICO|TRIF[AÁ]SICO)\b/i.test(part))||'';
    const powerMatch=inverterText.match(/\b(\d+(?:[.,]\d+)?)\s*KW\b/i);
    const components=Array.isArray(payload.componentesIncluidos)?payload.componentesIncluidos:[];
    const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .toLowerCase().replace(/[^a-z0-9]+/g,'');
    const makerKey=normalize(manufacturer),modelKey=normalize(model);
    const matchingLines=components.filter(line=>typeof line==='string'&&makerKey&&
      normalize(line).includes(makerKey)&&(!modelKey||normalize(line).includes(modelKey)));
    const inverterCount=matchingLines.reduce((total,line)=>{
      const quantity=String(line).match(/^\s*(\d+)\s*[×x]\s*/i);
      return total+(quantity?Number(quantity[1]):0);
    },0);
    const inverter=[manufacturer,model,inverterCount?`${inverterCount} ${inverterCount===1?'unidade':'unidades'}`:'',
      powerMatch?`potência informada ${powerMatch[1].replace('.',',')} kW`:''
    ].filter(Boolean).join(' · ');
    const structure=typeof payload.fixacao==='string'?payload.fixacao.trim():'';
    return Object.freeze({modules,inverter:inverter||'Dados do inversor a confirmar',structure});
  }
  function matchingKits(products,target,options={}) {
    const t=Number(target);
    if(!Number.isFinite(t)||t<=0)return [];
    return (Array.isArray(products)?products:[])
      .filter(p=>p?.kind==='kit'&&p.active===true&&
        (p.approved===true||(options.includeHomologationCandidates===true&&p.payload?.statusHomologacao==='CANDIDATO_STC'))&&
        Number(p.price)>0)
      .map(p=>({product:p,generation:estimatedGeneration(p)}))
      .filter(x=>x.generation!==null&&x.generation>=t)
      .sort((a,b)=>a.generation-b.generation||Number(a.product.price)-Number(b.product.price)||String(a.product.id).localeCompare(String(b.product.id)))
      .map(x=>x.product);
  }
  function recommendedKit(products,target) {
    return matchingKits(products,target)[0]||null;
  }
  // Cada projeto de faixa pode pertencer a kits diferentes no mesmo carrinho.
  // linkedKits é a associação explícita; standaloneQty guarda projetos avulsos.
  // O SKU continua sendo o produto do catálogo, e a quantidade continua compatível
  // com a validação de preços no servidor.
  function setProjectForKit(input,kitId,projectId,include) {
    const lines=cleanLines(input);
    if(!lines.some(x=>x.id===kitId))throw Error('Kit não está no carrinho');
    if(!/^PRJ-B-[0-9]{3}$/.test(projectId))throw Error('Projeto de faixa inválido');
    const project=lines.find(x=>x.id===projectId);
    const standalone=project?(project.standaloneQty??project.qty):0;
    const linked=project?.linkedKits||[];
    const nextLinks=include
      ?(linked.includes(kitId)?linked:[...linked,kitId])
      :linked.filter(id=>id!==kitId);
    const qty=standalone+nextLinks.length;
    if(qty>99)throw Error('Limite de 99 projetos por faixa');
    const next=lines.filter(x=>x.id!==projectId);
    if(qty>0){
      if(!project&&next.length>=25)throw Error('Limite de 25 tipos de produto');
      next.push({id:projectId,qty,standaloneQty:standalone,linkedKits:nextLinks});
    }
    return cleanLines(next);
  }
  function removeKitProjectLinks(input,kitId) {
    const lines=cleanLines(input);
    const next=[];
    for(const x of lines){
      if(!/^PRJ-B-[0-9]{3}$/.test(x.id)||!x.linkedKits?.includes(kitId)){
        if(x.id!==kitId&&x.id!=='PRJ-'+kitId)next.push(x);
        continue;
      }
      const linkedKits=x.linkedKits.filter(id=>id!==kitId);
      const qty=x.standaloneQty+linkedKits.length;
      if(qty>0)next.push({...x,qty,linkedKits});
    }
    return cleanLines(next);
  }
  // Projetos explicitamente vinculados são ocultados como linha separada.
  // Se houver projeto avulso no mesmo SKU, mostrar só a quantidade avulsa.
  // Um PRJ-B legado sem linkedKits continua avulso, sem associação presumida.
  function cartDisplayRows(selected,catalog,rawLines=[]) {
    const items=Array.isArray(selected)?selected:[];
    const byId=new Map((Array.isArray(catalog)?catalog:[]).map(p=>[p.id,p]));
    const chosen=new Set(items.map(x=>x.id));
    const raw=new Map((Array.isArray(rawLines)?rawLines:[]).map(x=>[x.id,x]));
    return items.flatMap(item=>{
      if(item.id.startsWith('PRJ-WW-')){
        const project=byId.get(item.id),kitId=project?.payload?.kitCodigo;
        if(kitId&&chosen.has(kitId))return [];
      }
      const source=raw.get(item.id);
      if(item.id.startsWith('PRJ-B-')&&Array.isArray(source?.linkedKits)){
        const standalone=Number(source.standaloneQty)||0;
        if(standalone===0)return [];
        return [{...item,qty:standalone,amount:item.unit*standalone}];
      }
      return [item];
    });
  }
  // Verifica que o servidor salvou exatamente o carrinho e os vínculos escolhidos.
  // Impede abrir WhatsApp quando o backend antigo desconhece o campo linked_kits.
  function quoteSnapshotMatches(lines,orderItems) {
    let chosen;
    try { chosen=cleanLines(lines); } catch (_) { return false; }
    if(!Array.isArray(orderItems)||orderItems.length!==chosen.length)return false;
    const seen=new Set(),byId=new Map();
    for(const item of orderItems){
      if(!item||typeof item.sku!=='string'||seen.has(item.sku)||
         !Number.isInteger(item.qty)||item.qty<1)return false;
      seen.add(item.sku);
      byId.set(item.sku,item);
    }
    for(const line of chosen){
      const snapshot=byId.get(line.id);
      if(!snapshot||snapshot.qty!==line.qty)return false;
      const isProject=line.id.startsWith('PRJ-B-');
      if(!isProject){
        if(Array.isArray(snapshot.linked_kits)&&snapshot.linked_kits.length)return false;
        continue;
      }
      const expected=[...(line.linkedKits||[])].sort();
      const actual=Array.isArray(snapshot.linked_kits)
        ?snapshot.linked_kits.map(x=>x&&x.sku).sort():[];
      if(actual.some(x=>typeof x!=='string')||
         JSON.stringify(expected)!==JSON.stringify(actual))return false;
      const standalone=line.standaloneQty??line.qty;
      const actualStandalone=Number.isInteger(snapshot.standalone_qty)
        ?snapshot.standalone_qty:snapshot.qty;
      if(standalone!==actualStandalone)return false;
    }
    return true;
  }
  // Complemento de WhatsApp: deixa inequívoco qual kit recebeu cada projeto.
  // O valor permanece no item PRJ-B do carrinho, calculado pelo servidor.
  function linkedProjectNote(input,catalog) {
    const lines=cleanLines(input);
    const byId=new Map((Array.isArray(catalog)?catalog:[]).map(p=>[p.id,p]));
    const notes=[];
    for(const line of lines){
      if(!line.id.startsWith('PRJ-B-')||!line.linkedKits?.length)continue;
      for(const kitId of line.linkedKits){
        const kit=byId.get(kitId),project=byId.get(line.id);
        if(kit?.kind!=='kit'||project?.payload?.categoria!=='projetos')
          throw Error('Vínculo de projeto indisponível');
        notes.push('• '+kit.title+' ['+kit.id+'] — '+line.id);
      }
    }
    return notes.length
      ?'Projetos elétricos associados a cada kit (TRT não inclusa):\n'+notes.join('\n')
      :'';
  }
  function buildMessage(userEmail,selected,cents) {
    const email=String(userEmail||'').trim();
    if(!email.includes('@')||selected.length<1) throw Error('Pedido incompleto');
    const lines=[
      'Olá! Gostaria de solicitar uma cotação WW Solar.',
      'Cliente: '+email,'',
      ...selected.map(p=>'- '+p.qty+' × '+p.title+(p.id.startsWith('WW-')?'':' ['+p.id+']')+' — '+money(p.amount/100)),
      '', 'Total de referência: '+money(cents/100),
      'Confirmar preço final, disponibilidade, frete e condições de pagamento.',
      'Pedido para negociação; não é compra concluída.'
    ];
    return lines.join('\n');
  }
  function cleanLines(input) {
    if(!Array.isArray(input)||input.length>25) throw Error('Carrinho excedeu limite');
    const byId=new Map();
    for(const item of input){
      const id=String(item.id||'');
      if(!/^[A-Za-z0-9-]{3,64}$/.test(id)) throw Error('Produto inválido');
      if(byId.has(id)) throw Error('Produto duplicado');
      const qty=quantity(item.qty);
      const line={id,qty};
      if(id.startsWith('PRJ-B-')&&
        (Object.prototype.hasOwnProperty.call(item,'linkedKits')||
         Object.prototype.hasOwnProperty.call(item,'standaloneQty'))){
        if(!Array.isArray(item.linkedKits)||item.linkedKits.length>25)
          throw Error('Vínculos de projeto inválidos');
        const linkedKits=[];
        for(const kitId of item.linkedKits){
          if(typeof kitId!=='string'||!/^[A-Za-z0-9-]{3,64}$/.test(kitId)||
             linkedKits.includes(kitId))throw Error('Vínculo de kit inválido');
          linkedKits.push(kitId);
        }
        const standalone=Number(item.standaloneQty);
        if(!Number.isInteger(standalone)||standalone<0||standalone>99||
           standalone+linkedKits.length!==qty)
          throw Error('Quantidade de projetos inconsistente');
        line.standaloneQty=standalone;
        line.linkedKits=linkedKits;
      }
      byId.set(id,line);
    }
    return [...byId.values()];
  }
  const QUOTE_MINUTES=25;
  function quoteRemainingMs(updatedAt,nowMs) {
    const start=Date.parse(String(updatedAt||''));
    const now=Number(nowMs);
    if(!Number.isFinite(start)||!Number.isFinite(now)) return 0;
    return Math.max(0,(QUOTE_MINUTES*60*1000)-(now-start));
  }
  function quoteClock(remainingMs) {
    const seconds=Math.max(0,Math.ceil(Number(remainingMs||0)/1000));
    return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  }
  // A vitrine e o painel usam exatamente o mesmo envelope público de homologação.
  // Registros candidatos não são convertidos em aprovados por esta leitura.
  function fotusSnapshotItems(body){
    if(!body||body.status!=='HOMOLOGACAO'||!Array.isArray(body.items)||
       body.items.length!==body.count||body.count<1||body.count>3000)throw Error('Base Fotus inválida');
    const ids=new Set();
    for(const p of body.items){
      if(!p||p.kind!=='kit'||p.active!==true||
         p.approved!==false||p.payload?.statusHomologacao!=='CANDIDATO_STC'||
         typeof p.id!=='string'||!/^[-A-Za-z0-9]{3,64}$/.test(p.id)||ids.has(p.id)||
         typeof p.title!=='string'||p.title.trim().length<3||p.title.length>300||
         !Number.isFinite(Number(p.price))||Number(p.price)<=0||Math.abs(Math.round(Number(p.price)*100)/100-Number(p.price))>0.001||
         !Number.isInteger(Number(p.payload.placas))||Number(p.payload.placas)<=0||
         !Number.isFinite(Number(p.payload.moduloWp))||Number(p.payload.moduloWp)<=0||
         !Number.isFinite(Number(p.payload.potenciaKwp))||Math.abs(Number(p.payload.potenciaKwp)-Number(p.payload.placas)*Number(p.payload.moduloWp)/1000)>0.011||
         !p.payload.moduloFabricante||!p.payload.inversor||!p.payload.tipoRede||
         typeof p.payload.fixacao!=='string'||!p.payload.fixacao.trim()||p.payload.fixacao==='Sem estrutura'||
         !Array.isArray(p.payload.componentesIncluidos)||!p.payload.componentesIncluidos.length)
        throw Error('Registro Fotus inválido');
      ids.add(p.id);
    }
    return body.items;
  }
  function matchesApprovedSaleKit(candidate,record){
    return Boolean(candidate&&record&&candidate.id===record.id&&candidate.title===record.title&&
      record.active===true&&record.approved===true&&Number(record.price)===Number(candidate.price));
  }
  return Object.freeze({fotusSnapshotItems,matchesApprovedSaleKit,quantity,money,sumCart,PROJECT_TIERS,projectForKwp,GENERATION_FACTOR,kitKwp,estimatedGeneration,AREA_PER_MODULE_M2,AREA_DISCLAIMER,estimatedArea,kitCardIdentity,matchingKits,recommendedKit,cartDisplayRows,setProjectForKit,removeKitProjectLinks,quoteSnapshotMatches,linkedProjectNote,buildMessage,cleanLines,quoteRemainingMs,quoteClock,QUOTE_MINUTES});
});
