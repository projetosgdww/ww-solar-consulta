# Auditoria e limpeza controlada de código legado — 20/12/2026

**Escopo:** apenas branch de homologação, baseada em `release/wwsolar-pecas-v1`. Produção, banco de dados, preços e estrutura comercial não são alterados.

## Modificações de baixo risco

- [x] Isolar navegação inferior de celular em `catalogo-mobile-bottom-nav.css`, sem reaproveitar o CSS do slider de preços descontinuado.
- [x] Apontar fonte HTML e build para o CSS mobile específico.
- [x] Remover do JavaScript da vitrine o estado, os resets e o event listener da busca textual não utilizada.
- [x] Remover a UI de categorias de peças, seu estado e suas rotinas internas não alcançáveis na vitrine atual (a listagem comercial permanece exclusivamente de kits).
- [x] Excluir o seletor da busca oculta e o container de categorias do HTML da vitrine.
- [x] Retirar os seletores CSS dedicados à busca antiga e aos filtros de categoria, sem editar os estilos dos cards, do slider de geração e do carrinho.
- [x] Atualizar `README.md` para a arquitetura atual de Cloudflare Pages.
- [x] Build e deploy DEV concluídos com 289 testes aprovados e 0 falhas; página renderizada com 1.893 kits, geração, marcas e menu mobile disponíveis (snapshot público aprovado).

## Itens legados deliberadamente preservados

1. **Carrinho oculto** em `cliente-dev.html`: o controlador atual acessa IDs como `client-cart-lines`, `client-cart-total` e `client-cart-count`. Sua exclusão exige refatoração transacional separada.
2. **DOM inerte das páginas independentes**: `scripts/catalog-standalone-routes.mjs` e `scripts/build-cliente-dev.mjs` mantêm nós para controladores e rotas compartilhados; retirar exigiria testes de todas as páginas, inclusive autenticação e carrinho.
3. **Raiz histórica `index.html` + `app.js`**: o build oficial gera a home a partir de `cliente-dev.html`, mas não há confirmação de que os arquivos antigos não são usados por outro destino (por exemplo, antigo GitHub Pages). Sem exclusão nesta limpeza.
4. **Regras de build para branches históricas**: os gates de snapshots são também controles de isolamento de dados públicos; retirar sem analisar dependências pode causar vazamento, ausência de kits ou indisponibilidade.
5. **Projetos elétricos e administração**: integrações comerciais e controles de autorização permanecem intactos.

## Aceitação antes de sugerir publicação oficial

- Filtro de geração continua selecionando kit com geração suficiente e ordena por menor preço quando há filtro ativo.
- Marcas e logomarcas continuam clicáveis; limpar geração não apaga seleção de marca.
- Rotas de simulação, consumo, artigos, projetos, economia e administração mantêm navegação e controles.
- Menu inferior continua visível no mobile; cabeçalho e posição dos atalhos preservados.
- Modal de kit, cotação, carrinho, projetos avulsos e WhatsApp não sofrem regressões.
- O build não contém artefatos privados indevidos e não inclui os dois filtros removidos.
- Testes automatizados passam; DEV é testado visualmente antes da autorização de produção.

**Status:** homologação técnica DEV aprovada em testes automatizados. A validação visual final e qualquer publicação oficial dependem de aprovação específica. Produção inalterada.
