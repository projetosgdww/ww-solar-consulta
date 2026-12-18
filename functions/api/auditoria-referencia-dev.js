// Auditoria de Fatura suspensa por decisão comercial. Não consulta API ou dados.
export function onRequest(){return new Response(JSON.stringify({ok:false,code:'FEATURE_DISABLED'}),{status:404,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});}
