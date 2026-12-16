import {handleShare} from '../../share-service.mjs';
export function onRequest(context){return handleShare(context.request,context.env);}
