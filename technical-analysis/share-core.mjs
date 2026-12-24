function buildPublicSnapshot(input){
 const str=(v,n,max=200)=>{if(typeof v!=="string"||!v.trim()||v.length>max)throw Error("Campo público inválido: "+n);return v.trim();};
 const num=(v,n,min=0,max=Number.MAX_SAFE_INTEGER)=>{if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)throw Error("Número inválido: "+n);return v;};
 const int=(v,n,min=0)=>{num(v,n,min);if(!Number.isSafeInteger(v))throw Error("Inteiro inválido: "+n);return v;};
 const {project,generation,alternatives}=input;
 if(!Array.isArray(alternatives)||alternatives.length!==1)throw Error("Cada relatório exige exatamente um orçamento");
 if(!Array.isArray(generation.months)||generation.months.length!==12)throw Error("Geração incompleta");
 const year=int(generation.year,"ano",1900);if(year>2200)throw Error("Ano inválido");
 const dcKwp=num(project.dcKwp,"kWp",.001);
 const pr=num(generation.pr,"PR",.01,1);
 let total=0;
 const months=generation.months.map((m,i)=>{
 const days=new Date(Date.UTC(year,i+1,0)).getUTCDate();
 if(m.month!==i+1||m.days!==days)throw Error("Calendário inconsistente");
 const hsp=num(m.hsp,"HSP",0,24),kwh=dcKwp*hsp*days*pr;
 if(Math.abs(num(m.kwh,"kWh")-kwh)>.01)throw Error("Geração mensal inconsistente");
 total+=kwh;return {month:i+1,days,hsp,kwh,cumulativeKwh:total};
 });
 const options=alternatives.map(a=>({
 label:str(a.label,"alternativa"),
 salePriceCents:a.priceStatus==="on_request"
  ?(a.salePriceCents===null?null:(()=>{throw Error("Preço sob consulta não pode ter valor público")})())
  :int(a.salePriceCents,"preço de venda",1),
 priceStatus:a.priceStatus==="on_request"?"on_request":"fixed",
 structure:{manufacturer:str(a.structure.manufacturer,"fabricante"),model:str(a.structure.model,"modelo")},
 equipment:(Array.isArray(a.equipment)&&a.equipment.length>0&&a.equipment.length<=100?a.equipment:(()=>{throw Error("Equipamentos inválidos")})()).map(e=>({kind:str(e.kind,"tipo",50),manufacturer:str(e.manufacturer,"fabricante"),model:str(e.model,"modelo"),quantity:int(e.quantity,"quantidade",1)})),
 technicalStatus:["preliminary","pending","incompatible"].includes(a.technicalStatus)?a.technicalStatus:(()=>{throw Error("Status inválido")})()
 }));
 return {schemaVersion:1,project:{title:str(project.title,"título"),municipality:str(project.municipality,"município"),state:str(project.state,"UF",2),dcKwp,acKw:num(project.acKw,"kW",.001)},generation:{year,source:str(generation.source,"fonte",500),pr,months,annualKwh:total,averageMonthlyKwh:total/12},alternatives:options,disclaimer:"Estimativa e pré-dimensionamento, sujeitos à validação técnica. Frete grátis para os equipamentos. Serviços conforme condições comerciais expressamente apresentadas."};
}

async function generateShareToken(webCrypto=globalThis.crypto){
 const bytes=webCrypto.getRandomValues(new Uint8Array(32));
 return Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
}

const isShareToken=token=>typeof token==='string'&&/^[0-9a-f]{64}(?:\.[0-9a-f]{24}(?:[0-9a-f]{2}){17,496})?$/.test(token);
const toBytes=hex=>Uint8Array.from(hex.match(/../g),part=>parseInt(part,16));
const toHex=bytes=>Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');

// The database authenticates the complete link by hash and keeps no customer name.
async function sealShareName(secret,name,encryptionKey,webCrypto=globalThis.crypto){
 const key=await webCrypto.subtle.importKey('raw',toBytes(encryptionKey),'AES-GCM',false,['encrypt']);
 const iv=webCrypto.getRandomValues(new Uint8Array(12));
 const sealed=await webCrypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(name));
 return secret+'.'+toHex(iv)+toHex(new Uint8Array(sealed));
}
async function openShareName(token,encryptionKey,webCrypto=globalThis.crypto){
 const encoded=token.split('.')[1];
 const key=await webCrypto.subtle.importKey('raw',toBytes(encryptionKey),'AES-GCM',false,['decrypt']);
 const plain=await webCrypto.subtle.decrypt({name:'AES-GCM',iv:toBytes(encoded.slice(0,24))},key,toBytes(encoded.slice(24)));
 return new TextDecoder('utf-8',{fatal:true}).decode(plain);
}

async function sealHistoryName(reportId,name,encryptionKey,webCrypto=globalThis.crypto){
 const key=await webCrypto.subtle.importKey('raw',toBytes(encryptionKey),'AES-GCM',false,['encrypt']);
 const iv=webCrypto.getRandomValues(new Uint8Array(12));
 const sealed=await webCrypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('wwsolar:history:v1:'+reportId)},key,new TextEncoder().encode(name));
 return toHex(iv)+toHex(new Uint8Array(sealed));
}
async function openHistoryName(reportId,encoded,encryptionKey,webCrypto=globalThis.crypto){
 if(typeof encoded!=='string'||!/^[0-9a-f]{24}(?:[0-9a-f]{2}){17,496}$/.test(encoded))throw Error('Nome cifrado inválido');
 const key=await webCrypto.subtle.importKey('raw',toBytes(encryptionKey),'AES-GCM',false,['decrypt']);
 const plain=await webCrypto.subtle.decrypt({name:'AES-GCM',iv:toBytes(encoded.slice(0,24)),additionalData:new TextEncoder().encode('wwsolar:history:v1:'+reportId)},key,toBytes(encoded.slice(24)));
 return new TextDecoder('utf-8',{fatal:true}).decode(plain);
}
async function sealHistoryToken(reportId,token,encryptionKey,webCrypto=globalThis.crypto){
 if(!isShareToken(token))throw Error('Token inválido');
 const key=await webCrypto.subtle.importKey('raw',toBytes(encryptionKey),'AES-GCM',false,['encrypt']);
 const iv=webCrypto.getRandomValues(new Uint8Array(12));
 const sealed=await webCrypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('wwsolar:history-link:v1:'+reportId)},key,new TextEncoder().encode(token));
 return toHex(iv)+toHex(new Uint8Array(sealed));
}
async function openHistoryToken(reportId,encoded,encryptionKey,webCrypto=globalThis.crypto){
 if(typeof encoded!=='string'||!/^[0-9a-f]{24}(?:[0-9a-f]{2}){80,1000}$/.test(encoded))throw Error('Link cifrado inválido');
 const key=await webCrypto.subtle.importKey('raw',toBytes(encryptionKey),'AES-GCM',false,['decrypt']);
 const plain=await webCrypto.subtle.decrypt({name:'AES-GCM',iv:toBytes(encoded.slice(0,24)),additionalData:new TextEncoder().encode('wwsolar:history-link:v1:'+reportId)},key,toBytes(encoded.slice(24)));
 const token=new TextDecoder('utf-8',{fatal:true}).decode(plain);
 if(!isShareToken(token))throw Error('Link inválido');
 return token;
}

async function hashShareToken(token,webCrypto=globalThis.crypto){
 if(!isShareToken(token))throw Error("Token inválido");
 const digest=await webCrypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
}

function canReadShare({expiresAt,revokedAt},nowMs){
 if(!Number.isFinite(nowMs)||typeof expiresAt!=="string"||revokedAt!==null)return false;
 const expires=Date.parse(expiresAt);return Number.isFinite(expires)&&nowMs<expires;
}
export {buildPublicSnapshot,generateShareToken,hashShareToken,canReadShare,isShareToken,sealShareName,openShareName,sealHistoryName,openHistoryName,sealHistoryToken,openHistoryToken};
