# Fonte de preços — arquitetura DEV

O catálogo público recebe apenas preços finais autorizados e dados técnicos aprovados para exibição. Informações internas e o processamento comercial permanecem fora dos arquivos estáticos e do código entregue ao navegador.

A integração administrativa fica desativada enquanto não houver armazenamento DEV isolado, autenticação verificada no servidor e autorização por perfil. Reativações exigem validação de segurança, integridade, idempotência e rollback.

A vitrine não substitui automaticamente a base comercial publicada. Kits candidatos continuam identificados como itens em homologação até aprovação administrativa.
