import test from 'node:test';
import assert from 'node:assert/strict';
import {performanceHtml,applyPerformancePreview} from '../scripts/performance-preview.mjs';

test('prévia prioriza apenas a imagem adequada ao viewport',()=>{
  const html=performanceHtml('<head></head><div class="hero-visual"></div>');
  assert.match(html,/hero-solar-mobile\.webp" media="\(max-width: 600px\)"/);
  assert.match(html,/hero-solar-ww\.webp" media="\(min-width: 601px\)"/);
  assert.match(html,/fetchpriority="high"/);
});
test('não altera o build oficial',async()=>{
  await applyPerformancePreview('/diretorio-inexistente','release/wwsolar-pecas-v1');
});
test('falha se estrutura do hero mudar',()=>{
  assert.throws(()=>performanceHtml('<head></head>'));
});
