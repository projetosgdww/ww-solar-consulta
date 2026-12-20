import {readdir,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// A prévia de modais contém somente o painel e seus recursos estáticos.
const root='dist-cliente-dev';
const allowed=new Set([
 'admin.html','admin/propostas.html','admin-dev.js','admin-dev.css',
 'cliente-dev.css','styles.css','palette-wwsolar.css','favicon.svg',
 'cliente-dev-config.js','cliente-core.js','economia-solar-tarifas.js',
 'economia-solar-core.js','economia-solar-aneel.js','economia-solar-ecr.js',
 'privacidade.html','termos.html','legal.css','_headers','404.html'
]);
async function prune(dir=''){
 for(const entry of await readdir(join(root,dir),{withFileTypes:true})){
  const path=dir?dir+'/'+entry.name:entry.name;
  if(entry.isDirectory()){
   if(path==='admin')await prune(path);
   else await rm(join(root,path),{recursive:true,force:true});
  }else if(!allowed.has(path))await rm(join(root,path));
 }
}
await prune();
await writeFile(join(root,'index.html'),'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Prévia WW Solar</title><p><a href="/admin/propostas">Abrir painel de propostas</a></p></html>');
