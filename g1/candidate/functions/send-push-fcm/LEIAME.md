# send-push-fcm (candidato — não implantado)

Complemento do `send-push`: além do Web Push, envia o aviso de atribuição pelo Firebase (FCM v1)
para os tokens de `push_tokens_nativos` do entregador do pedido (destinatário lido do banco, como no `send-push`).

Segredo necessário no backend: `FCM_SERVICE_ACCOUNT_JSON` (chave de conta de serviço do Firebase,
projeto `gasfacil-e2d13`). Depende da migração 021. Só promover com autorização explícita,
pois as funções do Cloud são implantadas automaticamente e o backend é compartilhado com produção.
