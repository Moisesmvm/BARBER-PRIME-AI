# BARBER-PRIME-AI

Plataforma SaaS para gestão inteligente de barbearias.

## Stack inicial

- Next.js App Router + React + TypeScript
- Tailwind CSS
- PostgreSQL + Prisma ORM
- Zod para validação
- Lucide para ícones

## Requisitos

- Node.js 20.9 ou superior
- npm
- PostgreSQL para executar as operações de banco de dados

## Executar localmente

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Acesse http://localhost:3000.

## Verificações

```powershell
npm run typecheck
npm run lint
npm run db:validate
npm run build
```

Configure `DATABASE_URL` no arquivo `.env` antes de executar comandos que precisem acessar o banco.

## Segurança multiempresa

Os registros operacionais são vinculados a uma barbearia, e a barbearia pertence a uma organização. Toda consulta e mutação futura deve validar o contexto da organização e da unidade no servidor. Não confiar em identificadores enviados pelo navegador como autorização.

## Estado do projeto

A interface inicial usa dados demonstrativos. Autenticação, autorização, operações CRUD, integração real com banco, testes automatizados de domínio e deploy ainda precisam ser implementados e validados.
