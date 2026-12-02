# BARBER-PRIME-AI — Plano de entregas acelerado

**Data:** 2026-12-02  
**Branch:** feat/fundacao-plataforma  
**Regra:** entregar fatias utilizáveis e testadas; não marcar etapa como concluída apenas porque o código foi escrito.

## Sequência de execução

### Marco 0 — Fundação executável
- [x] Repositório e branch de trabalho identificados.
- [x] Aplicação inicial Next.js/TypeScript e dependências identificadas.
- [x] Schema Prisma inicial identificado.
- [x] Direção arquitetural documentada.
- [x] Requisitos mínimos de segurança e privacidade documentados.
- [x] Pipeline de CI criado.
- [ ] Executar typecheck, lint, Prisma validate, testes e build.
- [ ] Corrigir erros encontrados e registrar evidências.

### Marco 1 — Base real de SaaS
- Autenticação e sessões no servidor.
- Organizações, unidades, membros e papéis.
- Contexto tenant obrigatório em todas as operações.
- Testes de isolamento com duas organizações.
- Migrações versionadas e seed de desenvolvimento.

### Marco 2 — Operação principal
- Profissionais e disponibilidade.
- Serviços e preços.
- Clientes e histórico.
- Agenda com prevenção de conflitos e histórico de alterações.
- Interface ligada ao banco, removendo dados demonstrativos.

### Marco 3 — Financeiro e retenção
- Caixa, lançamentos, despesas e comissões.
- Estoque e movimentações.
- Fidelização, pacotes e cupons.
- Relatórios operacionais.

### Marco 4 — Consultor visual
- Consentimento e gestão de imagens.
- Upload privado e retenção.
- Adaptador de IA para análise e geração de simulações.
- Quatro sugestões visuais, custos controlados e testes de privacidade.

### Marco 5 — Crescimento e publicação
- Inteligência comercial e campanhas.
- Integrações oficiais de comunicação e pagamento.
- Aprovação humana para publicações e cobranças.
- Observabilidade, backups, segurança e homologação.

## Estratégia para reduzir prazo

- Não iniciar microsserviços sem necessidade comprovada.
- Construir primeiro os fluxos que compartilham entidades e regras.
- Usar componentes de interface consistentes e acessíveis.
- Desenvolver módulos independentes em paralelo somente quando seus contratos estiverem definidos.
- Adiar integrações caras de IA até a agenda, autenticação e armazenamento estarem seguros.
- Fazer validação contínua; não acumular testes para o fim.

## Critério de aceite de cada marco

Cada marco só muda para VALIDADO quando houver:
1. Código revisado.
2. Typecheck e lint aprovados.
3. Testes relevantes aprovados.
4. Build de produção aprovado.
5. Testes de autorização e tenant quando houver dados de clientes.
6. Evidência do resultado e lista de limitações conhecidas.

## Situação real em 2026-12-02

### Implementado no código — ainda sem validação de execução
- Modelo de dados para usuários, organizações, unidades, membros, papéis, profissionais e trilha de auditoria.
- Cliente Prisma compartilhado no servidor.
- Verificação de acesso por organização/unidade, condicionada a receber a identidade de uma sessão autenticada.
- Serviços de cadastro/listagem de clientes e serviços, sempre limitados à unidade autorizada.
- Serviço de criação de agendamento com validação de pertencimento, duração calculada pelo serviço, verificação de sobreposição e transação serializável.
- Testes estruturais para conferir a presença dessas proteções.
- CI atualizado para gerar o Prisma Client antes das verificações.

### Ainda pendente
- Provedor real de autenticação e sessões.
- Rotas protegidas e integração da interface com os serviços.
- Migração de banco gerada e aplicada em ambiente de desenvolvimento.
- Testes de integração com PostgreSQL, incluindo concorrência e isolamento entre organizações.
- Execução confirmada de typecheck, lint, testes, Prisma validate e build.
- Disponibilidade/expediente de profissionais e regras de feriados/pausas.
