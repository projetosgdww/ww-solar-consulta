(() => {
  'use strict';
  const root=document.documentElement;
  const routes={home:'/',kits:'/#catalogo',simular:'/simular',artigos:'/artigos',
    economia:'/economia-solar',projetos:'/projetos',consumo:'/consumo'};
  const resolve=(url)=>{
    const path=url.pathname.replace(/\/$/,'')||'/';
    if(path==='/')return url.hash==='#catalogo'?'kits':'home';
    return ({'/cliente':'home','/cliente.html':'home','/index.html':'home',
      '/simular':'simular','/artigos':'artigos','/economia-solar':'economia',
      '/projetos':'projetos','/consumo':'consumo'})[path]||null;
  };
  const extra=document.getElementById('ww-extra-views');
  if(!extra)return;
  const views=new Map(),assets=new Map(),positions=new Map();
  const error=document.getElementById('ww-view-error');
  const titles={simular:'Simular',artigos:'Artigos',kits:'Ver kits',economia:'Economia Solar',
    projetos:'Projetos',consumo:'Consumo'};
  const homeTitle=root.dataset.wwHomeTitle||document.title;
  let current=resolve(new URL(location.href))||'home',generation=0;
  history.scrollRestoration='manual';
  const assetKey=src=>new URL(src,location.origin+'/').href;
  function script(src){
    const key=assetKey(src);
    if(!assets.has(key))assets.set(key,new Promise((ok,fail)=>{
      const tag=document.createElement('script');tag.src=key;
      tag.onload=ok;tag.onerror=()=>{assets.delete(key);tag.remove();fail(Error('Script indisponível'));};
      document.head.append(tag);
    }));
    return assets.get(key);
  }
  function stylesheet(src,group){
    return new Promise((ok,fail)=>{
      const tag=document.createElement('link');tag.rel='stylesheet';tag.href=assetKey(src);
      tag.dataset.wwStyle=group;
      tag.media=current===group?'all':'not all';
      tag.onload=ok;tag.onerror=()=>{tag.remove();fail(Error('Estilo indisponível'));};
      document.head.append(tag);
    });
  }
  function styles(){
    document.querySelectorAll('[data-ww-style]').forEach(tag=>{
      tag.media=tag.dataset.wwStyle===current?'all':'not all';
    });
    document.body.classList.toggle('eco-dashboard-page',current==='economia');
  }
  function loadView(view){
    if(views.has(view))return views.get(view);
    const promise=(async()=>{
      const response=await fetch('/ww-views/'+view+'.json');
      if(!response.ok)throw Error('Página indisponível');
      const data=await response.json();
      let box=extra.querySelector('[data-ww-extra="'+view+'"]');
      if(!box){
        box=document.createElement('div');box.dataset.wwExtra=view;
        box.innerHTML=data.main;extra.append(box);
      }
      box.hidden=current!==view;
      for(const css of data.styles){
        if(document.querySelector('style[data-ww-style="'+view+'"]'))break;
        const tag=document.createElement('style');tag.dataset.wwStyle=view;
        tag.media=current===view?'all':'not all';tag.textContent=css;document.head.append(tag);
      }
      for(const css of data.css){
        if(!document.querySelector('link[data-ww-style="'+view+'"]'))await stylesheet(css,view);
      }
      for(const src of data.scripts)await script(src);
      return box;
    })().catch(err=>{
      extra.querySelector('[data-ww-extra="'+view+'"]')?.remove();
      document.querySelectorAll('[data-ww-style="'+view+'"]').forEach(tag=>tag.remove());
      views.delete(view);throw err;
    });
    views.set(view,promise);return promise;
  }
  function menu(){
    document.querySelectorAll('#client-nav a,.ww-mobile-bottom-nav a').forEach(a=>{
      const target=resolve(new URL(a.href,location.href));
      if(target===current)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
  }
  function scrollToView(url,restore){
    requestAnimationFrame(()=>{
      if(restore!==undefined){window.scrollTo(0,restore);return;}
      const hash=url.hash.slice(1);
      const target=hash&&hash!=='catalogo'?document.getElementById(decodeURIComponent(hash)):
        current==='kits'?document.getElementById('catalogo'):
        current==='simular'?document.getElementById('client-finder'):null;
      if(target)target.scrollIntoView({block:'start',behavior:'auto'});
      else window.scrollTo(0,0);
    });
  }
  async function display(url,restore){
    const view=resolve(url);if(!view)return;
    const seq=++generation;
    current=view;root.dataset.wwView=view;
    extra.querySelectorAll('[data-ww-extra]').forEach(box=>{box.hidden=box.dataset.wwExtra!==view;});
    styles();menu();error.hidden=true;
    document.title=view==='home'?homeTitle:(titles[view]||'WW Solar')+' | WW Solar';
    if(view==='artigos'||view==='economia'){
      try{
        const box=await loadView(view);
        if(seq!==generation)return;
        box.hidden=false;styles();
      }catch(_){if(seq===generation){error.hidden=false;extra.hidden=false;}return;}
    }
    if(seq===generation)scrollToView(url,restore);
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const a=event.target.closest('a[href]');
    if(!a||a.target||a.hasAttribute('download'))return;
    const url=new URL(a.href,location.href);
    if(url.origin!==location.origin||url.search||!resolve(url))return;
    const inMenu=a.closest('#client-nav,.ww-mobile-bottom-nav');
    const catalogLink=url.pathname==='/'&&url.hash==='#catalogo';
    if(!inMenu&&!catalogLink)return;
    event.preventDefault();
    positions.set(location.href,window.scrollY);
    if(url.href!==location.href)history.pushState({wwSoft:true},'',url.href);
    void display(url);
  });
  window.addEventListener('popstate',()=>{
    const url=new URL(location.href);
    if(resolve(url))void display(url,positions.get(url.href));
    else location.reload();
  });
  document.getElementById('ww-view-retry').addEventListener('click',()=>void display(new URL(location.href)));
  // A primeira visita mantém o endereço e o conteúdo selecionados.
  void display(new URL(location.href));
})();
