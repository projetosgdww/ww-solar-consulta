import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';

export const PERFORMANCE_BRANCH='feat/performance-mobile-dev-20261219';
export const PRODUCTION_BRANCH='release/wwsolar-pecas-v1';

// Recursos adicionais são exclusivos da prévia de desempenho.
export function performanceHtml(html,preview=true){
  if(!html.includes('</head>')||!html.includes('class="hero-visual"'))throw Error('Hero da prévia ausente');
  const head=`<link rel="preload" as="image" href="/hero-solar-mobile.webp" media="(max-width: 600px)" fetchpriority="high">
<link rel="preload" as="image" href="/hero-solar-ww.webp" media="(min-width: 601px)" fetchpriority="high">
<style>@media(max-width:600px){#client-app > .hero .hero-visual{background-image:url('/hero-solar-mobile.webp')}}</style>
`;
  const optimized=html.replace('</head>',head+'</head>');
  if(!preview)return optimized;
  return optimized.replace('id="client-preview-disclaimer" hidden','id="client-preview-disclaimer"')
    .replace('Prévia DEV da vitrine pública · preços e informações da captura de 16/11/2026, sujeitos à confirmação. O catálogo oficial não foi alterado.','Prévia DEV · catálogo público de referência. Preços sujeitos à confirmação.');
}

export async function applyPerformancePreview(out,branch){
  if(![PERFORMANCE_BRANCH,PRODUCTION_BRANCH,'feat/logo-rodape-dev-20261219'].includes(branch))return;
  await copyFile(resolve('hero-solar-mobile.webp'),join(out,'hero-solar-mobile.webp'));
  for(const page of ['index','cliente']){
    const file=join(out,page+'.html');
    await writeFile(file,performanceHtml(await readFile(file,'utf8'),branch!==PRODUCTION_BRANCH));
  }
}
