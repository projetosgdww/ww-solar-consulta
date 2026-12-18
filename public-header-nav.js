'use strict';
// Navegação pública das páginas independentes (Economia Solar e Auditoria).
// O catálogo usa os seus próprios controladores de sessão e carrinho.
(() => {
  const toggle=document.getElementById('client-mobile-nav-trigger');
  const nav=document.getElementById('client-nav');
  if(!toggle||!nav)return;
  const query=window.matchMedia('(max-width: 1100px)');
  function setOpen(open,returnFocus=false){
    const expanded=Boolean(open&&query.matches);
    nav.classList.toggle('ww-mobile-nav-open',expanded);
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.setAttribute('aria-label',expanded?'Fechar navegação do catálogo':'Abrir navegação do catálogo');
    if(returnFocus)toggle.focus();
  }
  toggle.hidden=false;
  toggle.addEventListener('click',()=>setOpen(toggle.getAttribute('aria-expanded')!=='true'));
  nav.addEventListener('click',event=>{if(event.target?.closest?.('a'))setOpen(false);});
  document.addEventListener('click',event=>{if(!nav.contains(event.target)&&!toggle.contains(event.target))setOpen(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('ww-mobile-nav-open')){setOpen(false,true);event.preventDefault();}});
  query.addEventListener?.('change',event=>{if(!event.matches)setOpen(false);});
})();
