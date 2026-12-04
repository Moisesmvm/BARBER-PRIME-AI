# Autorização multi-tenant — implementação inicial

## O que existe nesta branch

- `User` representa a conta global.
- `Membership` vincula usuário a uma organização e define o papel.
- `Membership.shopId` opcional representa acesso restrito a uma unidade; nulo representa escopo da organização.
- `Professional` representa o profissional em uma unidade e pode ser associado a uma conta.
- `AuditEvent` registra ações administrativas e operacionais.
- `requireTenantContext` verifica no servidor se a unidade pertence à organização e se a conta possui vínculo ativo compatível.

## Regra de integração obrigatória

O argumento `authenticatedUserId` de `requireTenantContext` deve vir exclusivamente da sessão autenticada, validada no servidor. Não usar valor recebido em formulário, URL, query string, body ou cabeçalho fornecido pelo cliente.

Exemplo de sequência de uma futura rota:
1. Validar a sessão no servidor.
2. Obter o ID do usuário a partir da sessão.
3. Validar os parâmetros de organização e unidade.
4. Chamar `requireTenantContext`.
5. Executar a consulta de domínio sempre filtrando pelo `shopId` retornado no contexto.
6. Registrar ações sensíveis em `AuditEvent`.

## Limitações conhecidas — não considerar autenticação concluída

- Ainda não existe provedor de autenticação nem gestão de sessão implementados.
- `passwordHash` é apenas um campo opcional de compatibilidade futura; não há fluxo de senha, hashing, recuperação ou MFA.
- A criação de organização, unidade e vínculos ainda não possui serviços transacionais.
- A checagem de tenant é uma barreira da aplicação, não substitui testes de integração, políticas no banco ou revisão de segurança.
- A relação opcional `Membership.shopId` deve ser validada contra `organizationId` em toda criação/alteração de vínculo.
- O papel `PLATFORM_ADMIN` exige fluxo administrativo próprio e auditoria reforçada.

## Critérios antes de liberar rotas

- Testar usuário sem vínculo, vínculo inativo, vínculo de outra organização, acesso a unidade diferente e papel insuficiente.
- Testar que cliente, serviço e profissional usados em um agendamento pertencem à mesma unidade.
- Testar acesso concorrente e operações transacionais.
- Adicionar autenticação real e testes automatizados antes de expor operações a usuários.
