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

## Primeiro proprietário (bootstrap protegido)

A rota `POST /api/setup/owner` permite criar a primeira organização, unidade, conta OWNER e membership em uma única transação. Ela só funciona quando:

- `BARBER_PRIME_BOOTSTRAP_SECRET` está configurado com pelo menos 32 caracteres aleatórios;
- o cabeçalho `Authorization: Bearer <segredo>` corresponde ao segredo;
- ainda não existe nenhum usuário no banco.

O endpoint cria uma sessão para o proprietário após a transação. A criação do primeiro proprietário é bloqueada depois que qualquer usuário existir.

Exemplo de corpo JSON:

```json
{
  "ownerName": "Nome do proprietário",
  "ownerEmail": "proprietario@exemplo.com",
  "ownerPassword": "uma-senha-forte-com-12-ou-mais",
  "organizationName": "Minha Barbearia",
  "shopName": "Unidade Centro",
  "phone": "84999999999"
}
```

Envie o segredo somente por HTTPS e nunca o coloque no código, no navegador, em logs ou no Git. Remova `BARBER_PRIME_BOOTSTRAP_SECRET` do ambiente imediatamente após criar o proprietário. O endpoint retorna 404 quando o segredo não está configurado. A proteção contra múltiplas chamadas simultâneas usa transação serializável; conflitos devem ser tratados como tentativa já utilizada e verificados no banco antes de repetir.


## Histórico de migrations e bancos existentes

A branch inclui uma migration inicial do schema atual e uma migration posterior para sessões. Em banco PostgreSQL novo, configure `DATABASE_URL` e execute:

```powershell
npx prisma migrate deploy
npx prisma generate
```

Em banco que já recebeu tabelas por `prisma db push` ou por outro processo, **não execute migrate deploy diretamente**: a migration inicial tentará criar tabelas que podem já existir. Primeiro faça backup, compare o schema real com a migration inicial e execute um procedimento de baseline controlado (`prisma migrate resolve --applied 20261202190000_init`) somente depois de confirmar que todas as tabelas, índices, enums e constraints da migration já existem. Em seguida aplique a migration de sessões. Nunca use baseline para ocultar diferenças.
