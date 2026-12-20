# WW Solar — Catálogo Fotovoltaico

Catálogo público de kits fotovoltaicos da WW Solar, publicado pelo projeto **Cloudflare Pages `ww-solar`** no domínio [catalogo.wwplatform.com.br](https://catalogo.wwplatform.com.br/).

## Arquitetura atual

- **Branch oficial:** `release/wwsolar-pecas-v1` (publicação manual/validada).
- **Frontend:** HTML, CSS e JavaScript sem framework, reutilizando `cliente-core.js`.
- **Página fonte:** `cliente-dev.html`, com lógica em `cliente-dev.js` e estilos em `cliente-dev.css`.
- **Build:** `node scripts/build-cliente-dev.mjs` produz `dist-cliente-dev/`. O processo cria a home pública (`index.html`), rotas dedicadas, páginas administrativas e arquivos de navegação.
- **Filtros públicos:** geração desejada e seleção por logomarcas de módulos/inversores; a busca digitada e o slider de preço foram removidos. Quando há filtro de geração ou marca, kits elegíveis são ordenados por **menor preço antes da paginação**.
- **Navegação mobile:** `catalogo-mobile-bottom-nav.css` e `catalogo-mobile-nav.js`.
- **Dados públicos:** os snapshots autorizados, conforme a branch e as regras de `scripts/build-cliente-dev.mjs`. Dados comerciais internos, custos de aquisição e margens não podem ser publicados.
- **Cotação:** fluxo de solicitação, sem pagamento automático; o carrinho e a autenticação continuam separados da vitrine pública.

## Desenvolvimento e validação

1. Criar branch de manutenção baseada na release atual, sem editar diretamente a produção.
2. Executar os testes do repositório, incluindo os de segurança, precificação, carrinho, simulação, páginas dedicadas e navegação mobile. O build executa testes obrigatórios e verificações sintáticas antes de gerar os arquivos públicos.
3. Homologar em prévia do Cloudflare Pages. Atenção: dados e funcionalidades podem depender do hostname/branch autorizado.
4. Só publicar na branch oficial mediante autorização específica. Não presumir que o deploy automático está habilitado.
5. Validar domínio oficial, cache, geração, marcas, preços, carrinho e rotas após um deploy aprovado.

**Não usar Docker neste projeto.**

## Compatibilidade e arquivos históricos

- `index.html` e `app.js` na raiz representam a implementação inicial destinada ao GitHub Pages. **Não são a home nem o JavaScript produzidos pelo build atual**. Permanecem preservados até que outros destinos que possam usá-los sejam descartados formalmente.
- O gerador de rotas mantém determinados elementos ocultos/inertes para controladores compartilhados. O carrinho HTML oculto também possui nós atualizados pelo JavaScript; não eliminá-los isoladamente.
- Os scripts de build contêm regras explícitas para branches de prévia históricas. Só removê-las depois de verificar que não são mais necessárias.
- `catalogo-mobile-bottom-nav.css` contém apenas os estilos de navegação inferior; não deve receber estilos de filtros já removidos.
- Consulte `docs/auditoria-codigo-legado-20261220.md` para o escopo e os riscos da limpeza em DEV.

## Proteção de informações

Nunca adicionar ao repositório público planilhas privadas, bases de fornecedor, margens, custos de aquisição, chaves, segredos ou dados pessoais. Expor um arquivo publicamente em commits antigos não é corrigido apenas apagando-o na versão atual; qualquer incidente dessa natureza exige tratamento separado.

Os preços, a disponibilidade, a geração estimada, o frete e as condições comerciais continuam sujeitos à confirmação. A seleção de kit não substitui o dimensionamento técnico e a verificação de compatibilidade elétrica.
