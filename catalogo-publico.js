// Fonte comum da vitrine publicada e da Economia Solar. Somente leitura.
(function(root){
 'use strict';
 function create({C,getDb,isSoollarDraft,isGuest=()=>true,fetchResource=(...args)=>fetch(...args)}){
  const PUBLIC_KIT_FIELDS=['quantidadeInversores','potenciaKwp','faixaGeracaoKwh','geracaoMensalKwh',
    'freteInclusoParaCaninde','prazoEntregaDiasUteis','prazoAdicionalDiasUteis','placas','moduloWp','moduloFabricante','inversor','tipoRede','fixacao','componentesIncluidos','statusHomologacao','statusComercial'];
  const PUBLIC_CATEGORIES=new Set(['projetos']);
  function validatePublicItems(rows,max=200,allowHomologationCandidates=false){
    if(!Array.isArray(rows)||rows.length===0||rows.length>max)
      throw Error('Resposta pública inválida');
    const ids=new Set(),clean=[];
    for(const item of rows){
      if(!item||typeof item.id!=='string'||!/^[-A-Za-z0-9]+$/.test(item.id)||
         !['kit','piece'].includes(item.kind)||typeof item.title!=='string'||
         item.title.length>300||item.active!==true||
         (item.approved!==true&&!(allowHomologationCandidates&&item.approved===false&&item.payload?.statusHomologacao==='CANDIDATO_STC'))||
         !Number.isFinite(Number(item.price))||Number(item.price)<=0||
         ids.has(item.id))throw Error('Registro público não autorizado');
      // Compatibilidade durante o corte: ignora peças que possam vir de cache/RPC legado.
      if(item.kind==='piece'&&item.payload?.categoria!=='projetos')continue;
      if(item.kind==='piece'&&(
         !PUBLIC_CATEGORIES.has(item.payload?.categoria)||
         (item.payload.categoria==='projetos'&&!/^PRJ-B-/.test(item.id))
      ))throw Error('Serviço fora da vitrine permitida');
      if(item.kind==='kit'&&!/^([A-Z0-9]+-)/.test(item.id))
        throw Error('Kit com identificação inesperada');
      ids.add(item.id);
      const payload={};
      if(item.kind==='kit'){
        for(const field of PUBLIC_KIT_FIELDS){
          if(Object.prototype.hasOwnProperty.call(item.payload||{},field))
            payload[field]=item.payload[field];
        }
      }else payload.categoria=item.payload.categoria;
      clean.push({
        id:item.id,kind:item.kind,title:item.kind==='piece'?C.includedProjectPrice(item).title:item.title,
        price:Number(item.price),payload,active:true,approved:item.approved===true
      });
    }
    return clean;
  }
  // Retorna apenas dados técnicos aprovados para demonstração no DEV.
  // O catálogo comercial e seus preços continuam vindo da RPC pública original.
  const TECH_FIELDS=['quantidadeInversores','placas','moduloWp','moduloFabricante','tipoModulo',
    'inversor','tipoRede','fixacao','componentesIncluidos'];
  async function enrichDevKitDetails(items){
    if(!isGuest())return items;
    const {data,error}=await getDb().rpc('wwsolar_public_kit_details_dev');
    if(error||!Array.isArray(data))throw Error('Detalhes técnicos DEV indisponíveis');
    const details=new Map();
    for(const item of data){
      if(!item||typeof item.id!=='string'||!/^[-A-Za-z0-9]+$/.test(item.id)||
         !item.details||typeof item.details!=='object'||Array.isArray(item.details)||
         details.has(item.id))throw Error('Detalhes técnicos inválidos');
      const technical={};
      for(const field of TECH_FIELDS){
        const value=item.details[field];
        if(value===undefined||value===null)continue;
        if(field==='componentesIncluidos'){
          if(!Array.isArray(value)||value.length>45||
             value.some(v=>typeof v!=='string'||v.length>250))throw Error('Composição inválida');
          technical[field]=value;
        }else if(field==='placas'||field==='moduloWp'||field==='quantidadeInversores'){
          if(!Number.isFinite(Number(value))||Number(value)<0||Number(value)>5000)throw Error('Quantidade inválida');
          technical[field]=Number(value);
        }else{
          if(typeof value!=='string'||value.length>600)throw Error('Campo técnico inválido');
          technical[field]=value;
        }
      }
      details.set(item.id,technical);
    }
    return items.map(item=>item.kind!=='kit'?item:{
      ...item,payload:{...item.payload,...(details.get(item.id)||{})}
    });
  }
  async function readPublishedCatalogManifest(){
    const response=await fetchResource('./dados/catalogo-publicacao-v1.json',{cache:'no-store'});
    if(!response.ok)throw Error('Catálogo publicado indisponível');
    const manifest=await response.json();
    if(manifest.version!==1||!Array.isArray(manifest.groups)||typeof manifest.databaseIdPattern!=='string')
      throw Error('Publicação inválida');
    const {data:codes,error:codesError}=await getDb().rpc('wwsolar_public_kit_codes');
    if(codesError)throw Error('Códigos WW indisponíveis');
    C.registerKitCodes(codes);
    const snapshots=[];
    for(const group of manifest.groups){
      if(group.type==='fotus'||group.type==='sou'){
        const body={status:group.status,count:group.count,items:group.items};
        const rows=group.type==='sou'?C.souSnapshotItems(body):C.fotusSnapshotItems(body);
        snapshots.push(...validatePublicItems(rows,3000,true));
      }else if(group.type==='soollar'){
        if(group.status!=='HOMOLOGACAO_SOO'||!Array.isArray(group.items)||group.items.length!==group.count)
          throw Error('Publicação Soollar inválida');
        for(const p of group.items){
          if(!/^WW-SOO-FOR-\d{2}$/.test(p.id)||p.kind!=='kit'||p.active!==true||p.approved!==false||
            !isSoollarDraft(p)||!Number.isFinite(p.price)||p.price<=0||
            !Number.isSafeInteger(p.payload?.placas)||p.payload.placas<1)
            throw Error('Kit Soollar inválido');
        }
        snapshots.push(...group.items);
      }else throw Error('Origem de publicação desconhecida');
    }
    if(snapshots.length!==manifest.count||new Set(snapshots.map(p=>p.id)).size!==snapshots.length)
      throw Error('Publicação duplicada ou incompleta');
    return {snapshots,databaseRule:new RegExp(manifest.databaseIdPattern)};
  }
  async function publishedCatalog(items){
      const {snapshots,databaseRule}=await readPublishedCatalogManifest();
      const published=items.filter(item=>item.kind==='kit'&&item.approved===true&&databaseRule.test(item.id));
      const merged=[...items.filter(item=>item.kind!=='kit'),...snapshots,...published];
      if(new Set(merged.map(p=>p.id)).size!==merged.length)throw Error('Kit publicado duplicado');
      const enriched=await enrichDevKitDetails(merged);
      // Kits comerciais adicionais exigem os mesmos componentes explícitos dos snapshots.
      const publishedIds=new Set(published.map(item=>item.id));
      return enriched.filter(item=>(!publishedIds.has(item.id)||C.missingComponents(item).length===0)&&(item.kind!=='kit'||C.inverterSizingPolicy(item.payload).ok)).map(C.includedProjectPrice);
  }
  return Object.freeze({validatePublicItems,enrichDevKitDetails,readPublishedCatalogManifest,publishedCatalog});
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.WWSolarPublicCatalog=api;
})(globalThis);
