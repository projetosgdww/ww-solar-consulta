/* Guia Solar — estado somente na página; nenhuma requisição ou persistência. */
(()=>{'use strict';
 const list=document.getElementById('guide-checklist'),text=document.getElementById('guide-progress-text'),bar=document.getElementById('guide-progress');
 if(!list||!text||!bar)return;
 const boxes=Array.from(list.querySelectorAll('input[type="checkbox"]'));
 function update(){const count=boxes.filter(box=>box.checked).length;text.textContent=count+' de '+boxes.length+' itens preparados';bar.value=count;}
 boxes.forEach(box=>box.addEventListener('change',update));update();

// Desktop: reutiliza o conteúdo do acordeão, sem duplicar textos na fonte.
 const tabs=document.getElementById('guide-desktop-tabs'),panel=document.getElementById('guide-desktop-panel'),main=document.getElementById('conteudo');
 if(!tabs||!panel||!main)return;
 const stages=Array.from(main.querySelectorAll('.guide-step'));
 if(stages.length!==7)return;
 const desktop=window.matchMedia('(min-width:1051px)');
 const buttons=stages.map((stage,index)=>{
  const button=document.createElement('button'),number=document.createElement('span'),label=document.createElement('span');
  button.type='button';button.className='guide-tab';button.id='guide-tab-'+(index+1);
  button.setAttribute('role','tab');button.setAttribute('aria-controls',panel.id);
  number.className='guide-tab-number';number.textContent=String(index+1);number.setAttribute('aria-hidden','true');
  label.textContent=stage.querySelector('summary > span:nth-child(2)').textContent;
  button.append(number,label);tabs.append(button);return button;
 });
 let active=0;
 function select(index,focus=false){
  active=index;
  buttons.forEach((button,i)=>{button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;});
  const heading=document.createElement('h2');heading.textContent=stages[index].querySelector('summary > span:nth-child(2)').textContent;
  panel.replaceChildren(heading,stages[index].querySelector('.guide-detail').cloneNode(true));
  panel.setAttribute('aria-labelledby',buttons[index].id);
  if(desktop.matches){stages.forEach((stage,i)=>{stage.open=i===index;});}
  if(focus)buttons[index].focus();
 }
 buttons.forEach((button,index)=>{
  button.addEventListener('click',()=>select(index));
  button.addEventListener('keydown',event=>{
   const next=event.key==='ArrowRight'?(index+1)%buttons.length:event.key==='ArrowLeft'?(index+buttons.length-1)%buttons.length:event.key==='Home'?0:event.key==='End'?buttons.length-1:null;
   if(next!==null){event.preventDefault();select(next,true);}
  });
 });
 stages.forEach((stage,i)=>stage.addEventListener('toggle',()=>{if(!desktop.matches&&stage.open&&i!==active)select(i);}));
 desktop.addEventListener('change',()=>{if(desktop.matches){const open=stages.findIndex(stage=>stage.open);select(open<0?active:open);}else{stages.forEach((stage,i)=>{stage.open=i===active;});}});
 select(0);tabs.hidden=false;panel.hidden=false;main.classList.add('guide-enhanced');

})();
