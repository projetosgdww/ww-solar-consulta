/* Guia Solar — estado somente na página; nenhuma requisição ou persistência. */
(()=>{'use strict';
 const list=document.getElementById('guide-checklist'),text=document.getElementById('guide-progress-text'),bar=document.getElementById('guide-progress');
 if(!list||!text||!bar)return;
 const boxes=Array.from(list.querySelectorAll('input[type="checkbox"]'));
 function update(){const count=boxes.filter(box=>box.checked).length;text.textContent=count+' de '+boxes.length+' itens preparados';bar.value=count;}
 boxes.forEach(box=>box.addEventListener('change',update));update();
})();
