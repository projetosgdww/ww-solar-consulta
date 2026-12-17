// Produce independent HTML documents. Retain inert hidden legacy DOM because
// the shared catalog controller binds all section IDs at startup.
export const routes={simular:{section:'catalogo',title:'Encontrar kit'},projetos:{section:'projetos',title:'Projetos'},consumo:{section:'consumo',title:'Consumo'}};
export function standalonePage(home,route){
 const item=routes[route];if(!item)throw Error('Rota desconhecida');
 let html=home.replace(/<body(?: class="([^"]*)")?>/,(_,classes='')=>'<body class="'+(classes?classes+' ':'')+'client-route" data-client-route="'+route+'">')
  .replace(/<title>[^<]*<\/title>/,'<title>'+item.title+' | WW Solar</title>')
  .replace('<meta name="robots" content="index,follow">','<meta name="robots" content="noindex,nofollow">')
  .replace(/<link rel="canonical" href="[^"]+">/,'<link rel="canonical" href="https://catalogo.wwplatform.com.br/'+route+'">')
  .replace(/(<nav class="nav audit-nav" id="client-nav"[\s\S]*?<\/nav>)/,n=>n.replace('href="#catalogo"','href="./#catalogo"').replace('href="./'+route+'"','href="./'+route+'" aria-current="page"'));
 for(const id of ['simulador','projetos','consumo','catalogo','informacoes']){
  if(id===item.section)continue;
  html=html.replace(new RegExp('(<section\\b[^>]*\\bid="'+id+'"[^>]*)(>)'),'$1 data-route-inactive inert hidden$2');
 }
 html=html.replace('<section class="hero">','<section class="hero" data-route-inactive inert hidden>');
 html=html.replace('<div class="shell client-welcome" id="client-welcome">','<div class="shell client-welcome" id="client-welcome" data-route-inactive inert hidden>');
 if(!html.includes('data-client-route="'+route+'"')||!html.includes('href="./'+route+'" aria-current="page"'))throw Error('Falha ao gerar rota '+route);
 return html;
}
