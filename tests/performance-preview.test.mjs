import test from 'node:test';
import assert from 'node:assert/strict';
import {performanceHtml,applyPerformancePreview} from '../scripts/performance-preview.mjs';

test('prévia prioriza apenas a imagem adequada ao viewport',()=>{
  const html=performanceHtml('<head></head><div class="hero-visual"></div>');
  assert.match(html,/hero-solar-mobile\.webp" media="\(max-width: 600px\)"/);
  assert.match(html,/hero-solar-ww\.webp" media="\(min-width: 601px\)"/);
  assert.match(html,/fetchpriority="high"/);
});
test('não altera branches fora do escopo',async()=>{
  await applyPerformancePreview('/diretorio-inexistente','outra-branch');
});
test('falha se estrutura do hero mudar',()=>{
  assert.throws(()=>performanceHtml('<head></head>'));
});

test('produção preserva a visibilidade e o texto dos avisos',()=>{
  const source='<head></head><div class="hero-visual"></div><p id="client-preview-disclaimer" hidden>Prévia DEV</p>';
  const html=performanceHtml(source,false);
  assert.match(html,/id="client-preview-disclaimer" hidden/);
  assert.match(html,/hero-solar-mobile/);
});
