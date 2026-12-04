import {isShareToken} from './share-core.mjs';

export async function shareRequest(getAccessToken,data,fetcher=fetch){
 const token=await getAccessToken();if(typeof token!=='string'||!token)throw Error('Entre novamente na administração.');
 const response=await fetcher('/api/technical-share',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
 let result;try{result=await response.json();}catch{throw Error('API respondeu fora do formato JSON (HTTP '+response.status+').');}
 if(!response.ok)throw Error(typeof result.error==='string'?result.error:'Compartilhamento indisponível.');
 return result;
}
export function reportUrl(origin,token){if(!isShareToken(token))throw Error('Token inválido.');return new URL('/report.html#'+token,origin).href;}
