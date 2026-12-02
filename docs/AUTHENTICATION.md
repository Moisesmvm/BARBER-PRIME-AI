# Autenticação e sessões

## Implementado na branch `feat/fundacao-plataforma`

- Hash de senha com scrypt e salt aleatório por senha.
- Senhas novas exigem de 12 a 128 caracteres.
- Token de sessão aleatório; somente o SHA-256 do token é persistido.
- Cookie de sessão HttpOnly, SameSite=Lax, Path=/ e Secure em produção.
- Sessões com validade de sete dias e revogação no logout.
- Consulta de sessão retorna somente ID, nome e e-mail do usuário ativo.
- Login não revela se o e-mail existe: credenciais inválidas recebem a mesma resposta.
- Sessões são removidas automaticamente quando o usuário é excluído.

## Rotas

- `POST /api/auth/login`: recebe `email` e `password`.
- `POST /api/auth/logout`: revoga a sessão atual e remove o cookie.
- `GET /api/auth/session`: informa se existe uma sessão válida.

## Pendências obrigatórias antes de produção

1. Implementar limitação de tentativas de login no proxy/edge ou serviço compartilhado, com armazenamento distribuído. Não usar apenas memória local em instâncias serverless.
2. Implementar fluxo seguro de criação inicial do proprietário, convite e recuperação de senha. Não existe cadastro público.
3. Exigir autenticação nas páginas e em todas as rotas de negócio; a existência destas rotas de autenticação não protege automaticamente as demais.
4. Implementar rotação/revogação global de sessões em troca de senha e desativação de conta.
5. Configurar HTTPS, segredo de ambiente e monitoramento de tentativas.
6. Criar testes de integração com PostgreSQL para login, expiração, logout, usuário desativado e isolamento de sessão.
7. Aplicar a migration em banco de desenvolvimento/homologação após backup e validação.

## Aplicação da migration

Execute em ambiente de desenvolvimento após configurar `DATABASE_URL`:

```powershell
npx prisma migrate deploy
npx prisma generate
```

Não execute `prisma db push` em produção. A migration ainda não foi aplicada a nenhum banco por esta entrega.
