const frame=document.querySelector('iframe'),content=document.querySelector('.modal-demo-content');
function send(){
 const f=frame.getBoundingClientRect(),c=content.getBoundingClientRect(),bar=document.querySelector('header').getBoundingClientRect();
 const top=Math.max(0,f.top,c.top,bar.bottom),bottom=Math.min(innerHeight,f.bottom,c.bottom);
 if(bottom-top>=80)frame.contentWindow.postMessage({type:'wwsolar:dialog-viewport',top:Math.max(0,top-f.top),height:bottom-top},location.origin);
}
content.addEventListener('scroll',send,{passive:true});
window.addEventListener('resize',send);
window.addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.origin===location.origin&&e.data?.type==='wwsolar:dialog-viewport-request')send();});
frame.addEventListener('load',send);
