(() => {
  'use strict';
  const groups={
    inverter:{label:'Inversor',brands:[['auxsol','Auxsol'],['deye','Deye'],['goodwe','GoodWe'],['solis','Solis'],['solplanet','Solplanet'],['sungrow','Sungrow'],['tsuness','Tsuness']]},
    module:{label:'Módulo',brands:[['ronma','Ronma Solar'],['solar-n-plus','Solar N Plus'],['tcl','TCL Solar']]}
  };
  const selected={inverter:'',module:''};
  const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function brandOf(product,group){
    const value=normalize(group==='inverter'?product.payload?.inversor:product.payload?.moduloFabricante);
    return groups[group].brands.find(([id,name])=>{
      const terms=id==='solar-n-plus'?['solar n plus']:id==='ronma'?['ronma']:id==='tcl'?['tcl']:[id];
      return terms.some(term=>new RegExp('(^|[^a-z0-9])'+term+'([^a-z0-9]|$)').test(value));
    })?.[0]||'';
  }
  let signature='',onChange=()=>{};
  function enableBrandMotion(button){
    button.addEventListener('pointerenter',event=>{
      if(event.pointerType==='mouse'||event.pointerType==='pen')button.classList.add('is-pointer-over');
    });
    for(const type of ['pointerleave','pointercancel']){
      button.addEventListener(type,()=>button.classList.remove('is-pointer-over'));
    }
  }
  function updateButtons(root){
    root.querySelectorAll('button[data-brand]').forEach(button=>{
      const active=button.dataset.group==='all'?Object.values(selected).every(v=>!v):selected[button.dataset.group]===button.dataset.brand;
      button.setAttribute('aria-pressed',String(active));
    });
  }
  function render(kits,callback){
    const root=document.getElementById('client-brand-filters');
    if(!root)return;
    onChange=callback;
    const available=Object.fromEntries(Object.keys(groups).map(g=>[g,new Set(kits.map(p=>brandOf(p,g)).filter(Boolean))]));
    const next=JSON.stringify(Object.values(available).map(s=>[...s].sort()));
    if(next!==signature){
      signature=next;root.replaceChildren();
      for(const [group,config] of Object.entries(groups)){
        if(!available[group].has(selected[group]))selected[group]='';
        if(!available[group].size)continue;
        const row=document.createElement('div');row.className='catalog-brand-row';
        const choices=document.createElement('div');choices.className='catalog-brand-choices';
        choices.setAttribute('role','group');choices.setAttribute('aria-label','Filtrar por '+config.label.toLowerCase());
        function add(id,name){
          const button=document.createElement('button');button.type='button';button.dataset.group=group;button.dataset.brand=id;
          button.className='catalog-brand-button';
          enableBrandMotion(button);
          button.setAttribute('aria-label',name+' · '+config.label);
          if(window.WWSOLAR_BRAND_LOGOS?.[id]){
            const img=document.createElement('img');img.src=window.WWSOLAR_BRAND_LOGOS[id];img.alt='';button.append(img);
          }else button.textContent=name;
          button.addEventListener('click',()=>{selected[group]=selected[group]===id?'':id;updateButtons(root);onChange();});
          choices.append(button);
        }
        if(!root.childElementCount){
          const all=document.createElement('button');all.type='button';all.className='catalog-brand-button catalog-brand-all';
          enableBrandMotion(all);
          all.dataset.group='all';all.dataset.brand='';all.setAttribute('aria-label','Mostrar todas as marcas');all.title='Mostrar todas as marcas';
          all.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
          all.addEventListener('click',()=>{for(const g of Object.keys(selected))selected[g]='';updateButtons(root);onChange();});
          choices.append(all);
        }
        for(const [id,name] of config.brands)if(available[group].has(id))add(id,name);
        row.append(choices);root.append(row);
      }
    }
    updateButtons(root);
    root.hidden=!root.childElementCount;
  }
  function matches(product){
    return Object.keys(groups).every(g=>!selected[g]||brandOf(product,g)===selected[g]);
  }
  window.WWSolarBrandFilters={render,matches};
})();
