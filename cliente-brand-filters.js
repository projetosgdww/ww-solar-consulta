(() => {
  'use strict';
  const groups={
    inverter:{label:'Inversores',brands:[['auxsol','Auxsol'],['deye','Deye'],['goodwe','GoodWe'],['solis','Solis'],['solplanet','Solplanet'],['sungrow','Sungrow'],['saj','SAJ'],['tsuness','Tsuness']]},
    module:{label:'Módulos',brands:[['ronma','Ronma Solar'],['solar-n-plus','Solar N Plus'],['tcl','TCL Solar'],['tsun','TSUN'],['renepv','RenePV']]}
  };
  const structures=[['ceramica','Cerâmica'],['fibrocimento','Fibrocimento'],['fibrometal','Fibrometal'],['metalica','Metálica'],['mini-trilho','Mini trilho'],['laje','Laje'],['solo','Solo'],['outra','Outra estrutura']];
  // Small illustrations keep the structure choices as light as the brand logos.
  function structureIcon(id){
    const roof=(fill,stroke,ribs=5)=>'<path d="M5 20 29 5 44 12 20 28Z" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.2" stroke-linejoin="round"/>'+
      Array.from({length:ribs},(_,i)=>{
        const x=8+i*4.3,y=20-(x-5)*.625;
        return '<path d="M'+x.toFixed(1)+' '+y.toFixed(1)+' l15 7" fill="none" stroke="'+stroke+'" stroke-width="1.2" opacity=".8"/>';
      }).join('');
    const drawings={
      ceramica:'<path d="M10 22 19 5 34 8 25 27Z" fill="#df7136" stroke="#a94c25" stroke-width="1.2"/><path d="M15 23 24 6M20 25 29 7" stroke="#f5ab70" stroke-width="3" stroke-linecap="round"/><path d="M10 22q3 4 6 1 3 4 6 1 2 3 3 3" fill="none" stroke="#a94c25" stroke-width="1.5"/>',
      fibrocimento:roof('#b6b9b7','#858b88',6),
      fibrometal:roof('#aeb5b5','#747e7d',5),
      metalica:roof('#c6cdcf','#818b90',4),
      'mini-trilho':'<path d="M6 19 29 6 43 13 20 27Z" fill="#bbc2c2" stroke="#788386"/><path d="m10 21 20-12 4 2-20 12m4 2 20-12 4 2-20 12" fill="#e1e5e4" stroke="#778286" stroke-width="1.2"/>',
      laje:'<path d="M5 18 28 6 43 13 20 26Z" fill="#b8b9b6" stroke="#818783"/><path d="M5 18v4l15 8 23-13v-4L20 26Z" fill="#929793" stroke="#818783"/>',
      solo:'<path d="M12 22v8m19-15v9M8 30l9 2m10-8 9 2" stroke="#75827d" stroke-width="1.8" fill="none"/><path d="M4 17 28 5 44 12 20 25Z" fill="#446b88" stroke="#344e65" stroke-width="1.3"/><path d="m12 13 16 8m-8-12 16 8m-24 4 24-12" stroke="#9ab6c8" stroke-width="1"/>',
      outra:'<path d="M7 20 27 8 41 15 21 27Z" fill="#b8bfbc" stroke="#818b86"/><path d="M16 19h12" stroke="#65716a" stroke-width="2"/>'
    };
    return '<svg class="catalog-structure-icon" viewBox="0 0 48 36" aria-hidden="true" focusable="false">'+(drawings[id]||drawings.outra)+'</svg>';
  }
  const selected={inverter:'',module:'',structure:''};
  const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const cache=new WeakMap();
  function attributes(product){
    if(cache.has(product))return cache.get(product);
    const inverter=normalize(product.payload?.inversor),module=normalize(product.payload?.moduloFabricante);
    function brand(value,group){
      return groups[group].brands.find(([id])=>{
        const term=id==='solar-n-plus'?'solar n plus':id;
        return new RegExp('(^|[^a-z0-9])'+term+'([^a-z0-9]|$)').test(value);
      })?.[0]||'';
    }
    let fix=normalize(product.payload?.fixacao),types=[];
    if(/mini[\s-]*trilho/.test(fix))types.push('mini-trilho');
    else {
      if(/fibro[\s-]*metal/.test(fix)){types.push('fibrometal');fix=fix.replace(/fibro[\s-]*metal/g,'');}
      if(/\bceramic[oa]s?\b/.test(fix))types.push('ceramica');
      if(/\bfibrocimento\b/.test(fix))types.push('fibrocimento');
      if(/\bmetal(?:ic[oa]s?)?\b/.test(fix))types.push('metalica');
      if(/\blaje\b/.test(fix))types.push('laje');
      if(/\bsolo\b/.test(fix))types.push('solo');
    }
    if(!types.length)types=['outra'];
    const result={inverter:brand(inverter,'inverter'),module:brand(module,'module'),structure:types};
    cache.set(product,result);return result;
  }
  function matches(product,except='',selection=selected){
    if(!product||typeof product!=='object')return false;
    const a=attributes(product);
    return (!selection.inverter||except==='inverter'||a.inverter===selection.inverter)
      &&(!selection.module||except==='module'||a.module===selection.module)
      &&(!selection.structure||except==='structure'||a.structure.includes(selection.structure));
  }
  function options(kits,selection=selected){
    const result={inverter:new Set(),module:new Set(),structure:new Set()};
    for(const p of kits){
      const a=attributes(p);
      for(const group of ['inverter','module','structure']){
        if(!matches(p,group,selection))continue;
        if(group==='structure')a.structure.forEach(v=>result.structure.add(v));
        else if(a[group])result[group].add(a[group]);
      }
    }
    return result;
  }
  function clear(){for(const g of Object.keys(selected))selected[g]='';}
  let signature='',onChange=()=>{};
  function enableBrandMotion(button){
    button.addEventListener('pointerenter',event=>{
      if(event.pointerType==='mouse'||event.pointerType==='pen')button.classList.add('is-pointer-over');
    });
    for(const type of ['pointerleave','pointercancel'])
      button.addEventListener(type,()=>button.classList.remove('is-pointer-over'));
  }
  function updateButtons(root){
    root.querySelectorAll('button[data-filter-group]').forEach(button=>{
      const group=button.dataset.filterGroup,id=button.dataset.filterValue;
      const active=group==='all'? !selected.inverter&&!selected.module : selected[group]===id;
      button.setAttribute('aria-pressed',String(active));
    });
  }
  function render(kits,callback){
    const root=document.getElementById('client-brand-filters'),structureRoot=document.getElementById('client-structure-filters');
    if(!root||!structureRoot)return;
    onChange=callback;
    const available=options(kits);
    const next=JSON.stringify(Object.values(available).map(s=>[...s].sort()).concat([selected]));
    if(next!==signature){
      signature=next;
      const focused=document.activeElement,focusGroup=focused?.dataset?.filterGroup,focusValue=focused?.dataset?.filterValue;
      root.replaceChildren();structureRoot.replaceChildren();
      const heading=document.createElement('p');heading.className='catalog-brand-heading';heading.textContent='Consulte por marca';root.append(heading);
      function addButton(container,group,id,name,brand=false){
        const button=document.createElement('button');button.type='button';
        button.dataset.filterGroup=group;button.dataset.filterValue=id;
        button.className=brand?'catalog-brand-button':'catalog-structure-button';
        button.setAttribute('aria-label',name+(group==='inverter'?' · Inversores':group==='module'?' · Módulos':''));button.title=name;
        enableBrandMotion(button);
        if(group==='all'){
          button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
        }else if(brand&&window.WWSOLAR_BRAND_LOGOS?.[id]){
          const img=document.createElement('img');img.src=window.WWSOLAR_BRAND_LOGOS[id];img.alt='';button.append(img);
        }else if(group==='structure'){
          button.innerHTML=structureIcon(id);
          const label=document.createElement('span');label.textContent=name;button.append(label);
        }else button.textContent=name;
        button.addEventListener('click',()=>{
          if(group==='all'){selected.inverter='';selected.module='';}
          else selected[group]=selected[group]===id?'':id;
          onChange();
        });
        container.append(button);
      }
      let addedAll=false;
      for(const [group,config] of Object.entries(groups)){
        const ids=new Set(available[group]);if(selected[group])ids.add(selected[group]);
        if(!ids.size)continue;
        const row=document.createElement('div');row.className='catalog-brand-row';
        const caption=document.createElement('span');caption.className='catalog-brand-caption';caption.textContent=config.label;
        const choices=document.createElement('div');choices.className='catalog-brand-choices';
        choices.setAttribute('role','group');choices.setAttribute('aria-label','Filtrar por '+config.label.toLowerCase());
        if(!addedAll){addedAll=true;addButton(choices,'all','','Todas as marcas',true);}
        for(const [id,name] of config.brands)if(ids.has(id))addButton(choices,group,id,name,true);
        row.append(caption,choices);root.append(row);
      }
      const title=document.createElement('p');title.className='catalog-brand-heading';title.textContent='Filtrar por estrutura';
      const choices=document.createElement('div');choices.className='catalog-structure-choices';
      choices.setAttribute('role','group');choices.setAttribute('aria-label','Tipos de estrutura');
      const ids=new Set(available.structure);if(selected.structure)ids.add(selected.structure);
      for(const [id,name] of structures)if(ids.has(id))addButton(choices,'structure',id,name);
      if(ids.size)structureRoot.append(title,choices);
      if(focusGroup){
        const buttons=[...root.querySelectorAll('button[data-filter-group]'),...structureRoot.querySelectorAll('button[data-filter-group]')];
        buttons.find(b=>b.dataset.filterGroup===focusGroup&&b.dataset.filterValue===focusValue)?.focus({preventScroll:true});
      }
    }
    updateButtons(root);updateButtons(structureRoot);
    root.hidden=!root.querySelector('button[data-filter-group]');
    structureRoot.hidden=!structureRoot.querySelector('button[data-filter-group]');
    const reset=document.getElementById('client-filters-clear');
    if(reset){reset.onclick=()=>{clear();onChange('clear');};}
  }
  window.WWSolarBrandFilters={render,matches,options,clear,attributes,hasSelection:()=>Object.values(selected).some(Boolean)};
})();
