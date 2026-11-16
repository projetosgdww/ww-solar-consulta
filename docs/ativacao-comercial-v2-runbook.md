# Runbook de ativação — DEV

## Condições para ativação

- Confirmar isolamento entre DEV e produção.
- Confirmar autenticação e autorização no servidor para todas as rotas administrativas.
- Confirmar que respostas públicas contêm somente campos explicitamente autorizados.
- Confirmar que erros, logs e arquivos estáticos não expõem dados internos.
- Validar testes de acesso anônimo, usuário comum e Super Admin.
- Validar importação idempotente, integridade referencial e rollback.

Manter a integração desativada enquanto qualquer condição não estiver comprovada. Não alterar produção durante a homologação.
