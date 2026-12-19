import {buildWiringDiagramModel} from './wiring-diagram-model.mjs';
// SVG semantics: schematic only, not a physical wiring or protection diagram.
const el=(tag,props={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(props))n.setAttribute(k,String(v));return n;};
export const mpptRowLabel=row=>row.strings.length+' '+(row.strings.length===1?'string':'strings')+' · '+row.modules+' módulos';
function wiringCanvas(height,label){
 const svg=el('svg',{viewBox:'0 0 1120 '+height,role:'img','aria-label':label});
 const title=el('title');title.textContent=label;svg.append(title);
 const box=(x,y,w,h,fill,stroke='#d8e4db',r=9)=>svg.append(el('rect',{x,y,width:w,height:h,fill,stroke,rx:r,'stroke-width':1.2}));
 const line=(x1,y1,x2,y2,color='#FA4100',dashed=false)=>svg.append(el('line',{x1,y1,x2,y2,stroke:color,'stroke-width':2.5,'stroke-linecap':'round',...(dashed?{'stroke-dasharray':'7 6'}:{})}));
 const text=(x,y,value,color='#172123',size=13)=>{const t=el('text',{x,y,fill:color,'text-anchor':'middle','font-size':size,'font-family':'Arial, sans-serif','font-weight':650});t.textContent=String(value);svg.append(t);};
 return {svg,box,line,text};
}
export function renderWiringSvg(layout,inverterKw,unit=null){
 const {rows,totalStrings,totalModules}=buildWiringDiagramModel(layout),top=84,gap=12;
 const blocks=rows.map(row=>({row,h:Math.max(112,34+40*row.strings.length)}));
 const height=top+blocks.reduce((n,b)=>n+b.h+gap,0)+28;
 const restricted=layout.status==='constraint_exceeded';
 const label=(unit?'Inversor '+unit+' · ':'')+(restricted?'Cenário com limite excedido':'Arranjo preliminar')+' · '+totalStrings+' '+(totalStrings===1?'string':'strings')+' · '+totalModules+' módulos · '+rows.length+' '+(rows.length===1?'MPPT':'MPPTs');
 const {svg,box,line,text}=wiringCanvas(height,label);
 text(162,36,'STRINGS DE MÓDULOS','#536962',14);text(466,36,'ENTRADAS MPPT','#536962',14);text(820,36,'INVERSOR','#536962',14);text(1026,36,'SAÍDA CA','#536962',14);
 const active=[];let y=top;
 for(const {row,h} of blocks){
  const middle=y+h/2,qty=row.strings.length;
  box(356,y+5,210,h-10,qty?'#fff8f4':'#f5f7f4',qty?'#FA4100':'#d8e4db');
  text(461,y+36,'MPPT '+row.mppt,'#172123',17);
  text(461,y+62,mpptRowLabel(row),'#536962',12);
  row.strings.forEach((string,i)=>{
   const cy=y+(h-qty*40)/2+20+i*40;
   box(18,cy-16,282,32,'#f8faf7','#c4dcca',6);
   for(let k=0;k<Math.min(string.modules,6);k++)box(28+k*12,cy-10,8,20,'#243c37','#243c37',1);
   if(string.modules>6)text(106,cy+5,'…','#536962',12);
   text(185,cy+5,'String '+(i+1)+' · '+string.modules+' módulos','#172123',13);
   line(300,cy,326,cy,undefined,restricted);line(326,cy,356,middle+(i-(qty-1)/2)*12,undefined,restricted);
  });
  if(qty){line(566,middle,668,middle,'#355b4e');active.push(middle);}
  y+=h+gap;
 }
 if(active.length){
  const first=active[0],last=active[active.length-1],mid=(first+last)/2;
  line(668,first,668,last,'#355b4e');line(668,mid,737,mid,'#355b4e');
  box(737,mid-66,165,132,'#172123','#172123',14);
  text(819,mid-23,unit?'INVERSOR '+unit:'INVERSOR','#81F002',16);
  text(819,mid+10,Number(inverterKw).toLocaleString('pt-BR',{maximumFractionDigits:2})+' kW CA','#fff',18);
  text(819,mid+36,restricted?'Limite excedido':'Estudo preliminar',restricted?'#ffd5bf':'#d9e6df',11);
  line(902,mid,946,mid);box(946,mid-37,169,74,'#f0f9df','#cee7b2',9);
  text(1031,mid-7,'SAÍDA CA','#172123',15);text(1031,mid+18,'A confirmar','#536962',11);
 }
 return svg;
}

export function renderUnassignedWiringSvg({modules,inverters,acKw,micro,mppts}) {
 const quantity=Number(modules).toLocaleString('pt-BR')+' módulos';
 const inverterLabel=micro?'MICROINVERSORES':'INVERSOR'+(inverters===1?'':'ES');
 const allocation=micro?'Entradas individuais':mppts?mppts+(mppts===1?' MPPT por inversor':' MPPTs por inversor'):'Strings e MPPTs';
 // Keep the physical units separate even when electrical allocation is pending.
 // No module count or string length is inferred for an unverified unit.
 if(!micro&&Number.isSafeInteger(inverters)&&inverters>1&&inverters<=32){
  const count=Number.isSafeInteger(mppts)&&mppts>0&&mppts<=12?mppts:0;
  const height=100+inverters*132;
  const {svg,box,line,text}=wiringCanvas(height,quantity+' · '+inverters+' inversores · distribuição pendente');
  text(560,27,quantity+' no kit · distribuição a confirmar','#536962',15);
  for(let i=0;i<inverters;i++){
   const y=55+i*132;
   box(18,y,1084,116,'#f8faf7','#c4dcca');
   text(160,y+45,'Strings pendentes','#684238',15);
   text(160,y+68,'Módulos a distribuir','#536962',12);
   line(292,y+58,346,y+58,'#b65a32',true);
   box(346,y+12,320,92,'#fff8f4','#d7ad95');
   text(506,y+36,count?'MPPTs desta unidade':'Strings e MPPTs','#172123',15);
   text(506,y+60,count?Array.from({length:count},(_,j)=>j+1).join(' · '):'Quantidade a confirmar','#536962',14);
   text(506,y+83,'Strings a confirmar','#684238',12);
   line(666,y+58,730,y+58,'#b65a32',true);
   box(730,y+15,174,86,'#172123','#172123');
   text(817,y+48,'INVERSOR '+(i+1),'#81F002',15);
   text(817,y+72,(Number(acKw)/inverters).toLocaleString('pt-BR',{maximumFractionDigits:2})+' kW CA','#fff',15);
   line(904,y+58,936,y+58,'#b65a32',true);
   box(936,y+28,150,60,'#f0f9df','#cee7b2');
   text(1011,y+53,'SAÍDA CA','#172123',13);text(1011,y+73,'A confirmar','#536962',11);
  }
  return svg;
 }
 const {svg,box,line,text}=wiringCanvas(237,'Esquema do kit · '+quantity+' · '+inverters+' '+inverterLabel.toLowerCase()+' · distribuição pendente');
 text(162,36,'MÓDULOS DO KIT','#536962',14);
 text(461,36,micro?'ENTRADAS CC':'ATRIBUIÇÃO DE ENTRADAS','#536962',14);
 text(819,36,inverterLabel,'#536962',14);
 text(1031,36,'SAÍDA CA','#536962',14);

 const mid=133;
 box(18,mid-36,282,72,'#f8faf7','#c4dcca');
 for(let i=0;i<Math.min(4,modules);i++)box(31+i*16,mid-12,12,24,'#243c37','#243c37',2);
 text(186,mid+6,quantity,'#172123',17);
 line(300,mid,356,mid,'#b65a32',true);
 box(356,mid-45,210,90,'#fff8f4','#d7ad95');
 text(461,mid-7,allocation,'#172123',15);
 text(461,mid+17,micro?'Alocação por unidade a confirmar':'Distribuição a confirmar','#684238',12);
 line(566,mid,737,mid,'#587269',true);
 box(737,mid-58,165,116,'#172123','#172123',14);
 text(819,mid-20,inverterLabel,'#81F002',13);
 text(819,mid+7,Number(acKw).toLocaleString('pt-BR',{maximumFractionDigits:2})+' kW CA','#fff',17);
 text(819,mid+29,inverters+(inverters===1?' unidade':' unidades'),'#d9e6df',12);
 line(902,mid,946,mid,'#b65a32',true);
 box(946,mid-37,169,74,'#f0f9df','#cee7b2',9);
 text(1031,mid-7,'SAÍDA CA','#172123',15);
 text(1031,mid+18,'A confirmar','#536962',11);
 return svg;
}

export function renderMicroWiringSvg(layout, micro, acKw) {
 const {units, inputsPerUnit, totalModules, freeInputs, unassignedModules}=layout;
 const restricted=layout.status==='micro_constraint_exceeded';
 const rowHeight=124, top=76, first=top+rowHeight/2, last=first+rowHeight*(units.length-1);
 const label='Entradas individuais · '+totalModules+' módulos · '+units.length+
  (units.length===1?' microinversor':' microinversores')+' · '+freeInputs+' entradas livres'+
  (restricted?' · limite excedido':'');
 const {svg,box,line,text}=wiringCanvas(top+rowHeight*units.length+30,label);
 text(162,36,'MÓDULOS DO KIT','#536962',14);
 text(461,36,'ENTRADAS CC','#536962',14);
 text(819,36,'MICROINVERSORES','#536962',14);
 text(1031,36,'SAÍDA CA','#536962',14);
 for(const {unit,modules} of units){
  const y=first+(unit-1)*rowHeight;
  box(18,y-32,282,64,'#f8faf7','#c4dcca');
  text(158,y-5,modules+(modules===1?' módulo':' módulos'),'#172123',16);
  text(158,y+16,'Distribuição preliminar','#536962',11);
  line(300,y,356,y,undefined,restricted);

  box(356,y-42,210,84,'#fff8f4','#d7ad95');
  text(461,y-16,modules+' de '+inputsPerUnit+' entradas ocupadas','#172123',14);
  const cellWidth=22, gridStart=461-(inputsPerUnit*cellWidth-4)/2;
  for(let port=0;port<inputsPerUnit;port++){
   const assigned=port<modules;
   box(gridStart+port*cellWidth,y-3,18,23,assigned?'#355b4e':'#fbfdfb','#81998d',3);
   text(gridStart+port*cellWidth+9,y+13,port+1,assigned?'#fff':'#536962',10);
  }
  text(461,y+34,micro.mppts?micro.mppts+(micro.mppts===1?' MPPT':' MPPTs'):'Agrupamento MPPT pendente','#536962',10);
  line(566,y,737,y,'#355b4e',restricted);

  box(737,y-41,165,82,'#172123','#172123',12);
  text(819,y-10,'UNIDADE '+unit,'#81F002',14);
  text(819,y+14,(micro.acW/1000).toLocaleString('pt-BR')+' kW CA','#fff',15);
  line(902,y,920,y,'#355b4e');
 }
 const middle=(first+last)/2;
 line(920,first,920,last,'#355b4e');
 line(920,middle,946,middle);
 box(946,middle-34,169,68,'#f0f9df','#cee7b2');
 text(1031,middle-6,acKw.toLocaleString('pt-BR',{maximumFractionDigits:2})+' kW CA','#172123',15);
 text(1031,middle+16,'Potência nominal total','#536962',10);
 if(unassignedModules)text(160,last+64,unassignedModules+' módulo(s) sem entrada disponível','#a13213',12);
 return svg;
}
