(() => {
  'use strict';
  const groups={
    inverter:{label:'Inversor',brands:[['auxsol','Auxsol'],['deye','Deye'],['goodwe','GoodWe'],['solis','Solis'],['solplanet','Solplanet'],['sungrow','Sungrow'],['saj','SAJ'],['tsuness','Tsuness']]},
    module:{label:'Módulo',brands:[['ronma','Ronma Solar'],['solar-n-plus','Solar N Plus'],['tcl','TCL Solar'],['tsun','TSUN'],['renepv','RenePV']]}
  };
  const selected={inverter:'',module:''};
  const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function brandOf(product,group){
    const value=normalize(group==='inverter'?product.payload?.inversor:product.payload?.moduloFabricante);
    return groups[group].brands.find(([id])=>{
      const terms=id==='solar-n-plus'?['solar n plus']:id==='ronma'?['ronma']:id==='tcl'?['tcl']:[id];
      return terms.some(term=>new RegExp('(^|[^a-z0-9])'+term+'([^a-z0-9]|$)').test(value));
    })?.[0]||'';
  }
  let signature='',onChange=()=>{},activeTab='all';
  const hasSelection=()=>Object.values(selected).some(Boolean);
  const selectionCount=()=>Object.values(selected).filter(Boolean).length;
  function updateButtons(root){
    if(root){
      root.querySelectorAll('button[data-brand]').forEach(button=>{
        const group=button.dataset.group;
        const active=button.dataset.brand===''?selected[group]==='':selected[group]===button.dataset.brand;
        button.setAttribute('aria-pressed',String(active));
      });
    }
    const count=document.getElementById('catalog-brand-selection-count');
    if(count){
      const total=selectionCount();
      count.hidden=total===0;
      count.textContent=total+' '+(total===1?'marca selecionada':'marcas selecionadas');
    }
  }
  function selectTab(root,group,focus=false){
    activeTab=group;
    root.querySelectorAll('button[data-brand-tab]').forEach(button=>{
      const active=button.dataset.brandTab===group;
      button.setAttribute('aria-selected',String(active));
      button.tabIndex=active?0:-1;
      if(focus&&active)button.focus();
    });
    root.querySelectorAll('[data-brand-panel]').forEach(row=>{
      const active=group==='all'||row.dataset.brandPanel===group;
      row.hidden=!active;
    });
  }
  function addBrandPill(group,id,name){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.group=group;
    button.dataset.brand=id;
    button.className='catalog-brand-button'+(id===''?' catalog-brand-all':'');
    button.setAttribute('aria-label',id?name+' · '+groups[group].label:'Mostrar todas as marcas de '+groups[group].label.toLowerCase());
    if(id&&window.WWSOLAR_BRAND_LOGOS?.[id]){
      const img=document.createElement('img');
      img.src=window.WWSOLAR_BRAND_LOGOS[id];img.alt='';img.loading='lazy';
      button.append(img);
    }else button.textContent=name;
    button.addEventListener('click',()=>{
      selected[group]=selected[group]===id?'':id;
      updateButtons(document.getElementById('client-brand-filters'));
      onChange();
    });
    return button;
  }
  function render(kits,callback){
    const root=document.getElementById('client-brand-filters');
    if(!root)return;
    onChange=callback;
    const available=Object.fromEntries(Object.keys(groups).map(g=>[g,new Set(kits.map(p=>brandOf(p,g)).filter(Boolean))]));
    const next=JSON.stringify(Object.values(available).map(s=>[...s].sort()));
    if(next!==signature){
      signature=next;
      root.replaceChildren();
      for(const group of Object.keys(groups))if(!available[group].has(selected[group]))selected[group]='';
      const tabs=document.createElement('div');
      tabs.className='catalog-brand-tabs';
      tabs.setAttribute('role','tablist');
      tabs.setAttribute('aria-label','Tipo de fabricante');
      root.append(tabs);
      const panels=document.createElement('div');
      panels.className='catalog-brand-panels';
      root.append(panels);
      const keys=Object.keys(groups).filter(g=>available[g].size>0);
      const visibleTabs=['all',...keys];
      if(!visibleTabs.includes(activeTab))activeTab='all';
      for(const group of visibleTabs){
        const tab=document.createElement('button');
        tab.type='button';tab.className='catalog-brand-tab';tab.dataset.brandTab=group;
        tab.id='catalog-brand-tab-'+group;
        tab.setAttribute('role','tab');
        tab.setAttribute('aria-controls',group==='all'?keys.map(g=>'catalog-brand-panel-'+g).join(' '):'catalog-brand-panel-'+group);
        tab.textContent=group==='all'?'Todos':group==='inverter'?'Inversores':'Módulos';
        tab.addEventListener('click',()=>selectTab(root,group));
        tab.addEventListener('keydown',event=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
          event.preventDefault();
          const index=visibleTabs.indexOf(group);
          const nextGroup=event.key==='Home'?visibleTabs[0]:event.key==='End'?visibleTabs[visibleTabs.length-1]:
            visibleTabs[(index+(event.key==='ArrowRight'?1:visibleTabs.length-1))%visibleTabs.length];
          selectTab(root,nextGroup,true);
        });
        tabs.append(tab);
      }
      for(const group of keys){
        const row=document.createElement('div');
        row.className='catalog-brand-row';
        row.dataset.brandPanel=group;
        row.id='catalog-brand-panel-'+group;
        row.setAttribute('role','tabpanel');
        row.setAttribute('aria-labelledby','catalog-brand-tab-'+group);
        const choices=document.createElement('div');
        choices.className='catalog-brand-choices';
        choices.setAttribute('role','group');
        choices.setAttribute('aria-label','Filtrar por '+groups[group].label.toLowerCase());
        for(const [id,name] of groups[group].brands)if(available[group].has(id))choices.append(addBrandPill(group,id,name));
        row.append(choices);panels.append(row);
      }
      selectTab(root,activeTab);
    }
    root.hidden=!root.querySelector('button[data-brand]');
    updateButtons(root);
  }
  function matches(product){
    return Object.keys(groups).every(g=>!selected[g]||brandOf(product,g)===selected[g]);
  }
  function clearAll(notify=true){
    for(const group of Object.keys(selected))selected[group]='';
    updateButtons(document.getElementById('client-brand-filters'));
    if(notify)onChange();
  }
  window.WWSolarBrandFilters={render,matches,hasSelection,clearAll,selectionCount};
})();
