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
