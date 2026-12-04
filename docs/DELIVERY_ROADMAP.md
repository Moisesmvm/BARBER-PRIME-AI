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
- [x] Base de autenticação e sessões persistidas no servidor (implementada; ainda sem validação de execução).
- [x] Criação transacional da primeira organização, unidade e membership OWNER por bootstrap protegido.
- [ ] Gestão de convites, membros e papéis.
- [x] Helper de contexto tenant que deriva a identidade da sessão no servidor disponível.
- [ ] Aplicar o helper em todas as rotas e operações de negócio.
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
- [x] Fluxo protegido e de uso único para criação do primeiro proprietário, organização e unidade (ainda sem teste de execução).
- [ ] Convites para membros e recuperação de senha.
- Limitação distribuída de tentativas de login e testes de integração de autenticação.
- Proteger todas as páginas e rotas de negócio usando a sessão validada.
- Rotas de login/logout/consulta de sessão criadas; proteger as rotas de negócio e integrar a interface ainda está pendente.
- Migrations SQL do schema inicial e da tabela Session criadas; ainda não aplicadas em banco. Seed continua pendente.
- Testes de integração com PostgreSQL, incluindo concorrência e isolamento entre organizações.
- Execução confirmada de typecheck, lint, testes, Prisma validate e build.
- Disponibilidade/expediente de profissionais e regras de feriados/pausas.


## Atualização de autenticação — 2026-12-02

**Implementado no repositório (não equivale a validado):**
- Modelo Prisma `Session` com token hash único, validade, revogação e vínculo com usuário.
- Migration SQL para criar a tabela de sessões.
- Hash de senha com scrypt e salt aleatório.
- Cookie de sessão HttpOnly, SameSite=Lax e Secure em produção.
- Rotas POST login, POST logout e GET session.
- Testes estruturais para conferir os controles principais.

**Bloqueios/pendências de validação:**
- Não foi executado typecheck, lint, testes, Prisma validate ou build neste ambiente.
- Migration não foi aplicada a banco algum.
- Não existe onboarding seguro para criar o primeiro proprietário; por isso ainda não há como entrar em uma instalação vazia sem provisionar um usuário por procedimento administrativo seguro.
- Login ainda precisa de rate limit distribuído e testes contra abuso.
- Páginas e rotas de negócio ainda não estão protegidas automaticamente por esta entrega.


### Complemento — primeiro proprietário

- [x] Endpoint de bootstrap protegido por segredo de ambiente.
- [x] Bloqueio após a existência de qualquer usuário.
- [x] Criação transacional de organização, unidade, usuário OWNER, membership e evento de auditoria.
- [x] Criação de sessão após bootstrap.
- [ ] Teste de integração concorrente no PostgreSQL e validação de ponta a ponta.
- [ ] Remover o segredo de bootstrap do ambiente após o primeiro uso.


### Complemento — banco de dados

- [x] Migration inicial PostgreSQL para o schema SaaS atual.
- [x] Migration incremental para sessões.
- [x] Arquivo migration_lock.toml para PostgreSQL.
- [x] Orientação de baseline para bancos preexistentes.
- [ ] Validar migrations com Prisma CLI e PostgreSQL real.
- [ ] Criar seed de desenvolvimento seguro e idempotente.


### Complemento — identidade e tenant

- [x] `requireCurrentTenantContext` obtém o usuário por meio da sessão HttpOnly validada no servidor e só então verifica membership/unidade.
- [ ] Migrar todos os handlers/serviços de negócio para usar exclusivamente esse helper antes de expor endpoints.
- [ ] Adicionar testes de integração de isolamento entre duas organizações.


### Atualização — primeiras rotas operacionais (2026-12-02)

- [x] Resolver unidade e organização a partir da sessão atual, sem confiar em organizationId informado pelo navegador.
- [x] GET/POST de clientes por unidade, com validação e tratamento de telefone duplicado.
- [x] GET/POST de serviços por unidade, com restrição de papel para cadastro.
- [x] POST de agendamentos por unidade, com validação de payload e regra de conflito existente no serviço.
- [x] Testes estruturais das rotas tenant-scoped.
- [ ] Validar comportamento das rotas com PostgreSQL real e sessão/cookies de ponta a ponta.
- [ ] Adicionar GET/listagem, remarcação e cancelamento de agendamentos.
- [ ] Implementar expediente, pausas, feriados, bloqueios e disponibilidade do profissional.
- [ ] Integrar as telas do painel com estas APIs; os indicadores atuais continuam demonstrativos.


### Atualização — disponibilidade inteligente da agenda (2026-12-02)

**Implementado na branch; validação automatizada pendente:**
- [x] Modelos para expediente semanal da unidade e jornada semanal individual do profissional.
- [x] Modelos para pausas recorrentes da unidade e do profissional.
- [x] Modelo para bloqueios excepcionais por unidade ou profissional (folgas, férias, feriados e fechamentos especiais).
- [x] Migration incremental `20261202223000_add_schedule_availability`; não aplicada a banco real.
- [x] API PUT `/api/shops/{shopId}/schedule` para substituir, em transação, as regras semanais e pausas; somente PLATFORM_ADMIN, OWNER e MANAGER.
- [x] API GET `/api/shops/{shopId}/availability` para consultar horários livres por data, serviço e profissional.
- [x] Cálculo de disponibilidade usando fuso horário IANA configurado na unidade, expediente, jornada, pausas, bloqueios e agendamentos existentes.
- [x] Criação e remarcação de agendamentos agora verificam expediente e jornada configurados, pausas e bloqueios.
- [x] Testes estruturais adicionados para os modelos, APIs e regras principais.

**Limitações conhecidas desta entrega:**
- A API de consulta exige profissional selecionado; consulta sem profissional e distribuição automática entre profissionais ficam para evolução posterior.
- A configuração semanal permite múltiplos intervalos no mesmo dia, mas a interface administrativa ainda não foi integrada.
- [x] APIs GET/POST/DELETE de bloqueios excepcionais por unidade ou profissional, com validação de pertencimento e trilha de auditoria; edição de bloqueio existente ainda está pendente.
- Não há ainda testes de integração com PostgreSQL real nem teste específico de transições de horário de verão.
- Não considerar validado até CI concluir TypeScript, ESLint, Prisma validate, testes e build.



### Atualização — painel administrativo de expediente (2026-12-02)

**Implementado na branch `feat/fundacao-plataforma`:**
- [x] Endpoint autenticado `GET /api/shops` para listar somente unidades vinculadas ao usuário da sessão.
- [x] Endpoint `GET /api/shops/{shopId}/schedule` para carregar expediente, pausas e profissionais ativos.
- [x] Tela responsiva `/agenda/configuracao` com funcionamento semanal da unidade.
- [x] Configuração de jornada e intervalo individual do profissional selecionado.
- [x] Cadastro e remoção de bloqueios de folga, férias, feriados e fechamento especial.
- [x] Navegação lateral para a nova tela.
- [x] Ajuste para que salvar a jornada de um profissional não apague as jornadas dos demais profissionais da unidade.
- [x] Correção do contrato de parâmetros da rota de listagem de agendamentos, encontrada durante o build.

**Validação:**
- CI #68 passou integralmente após a correção do contrato da rota de agendamentos (testes, TypeScript, ESLint, Prisma e build).
- As alterações posteriores do painel e testes adicionais estão aguardando CI próprio.
- A tela ainda precisa de homologação manual com sessão e banco de dados configurados.
- Nenhuma migration foi aplicada ao banco real.


### Atualização — agenda visual inteligente (2026-12-02)

**Implementado na branch \`feat/fundacao-plataforma\`; aguardando CI e homologação:**
- [x] Nova tela responsiva \`/agenda\` com visualização diária, semanal e mensal.
- [x] Colunas por barbeiro, filtro por profissional e cores por situação do agendamento.
- [x] Carregamento de agendamentos usando a API autenticada e filtros de período no fuso horário da unidade.
- [x] Consulta de horários disponíveis pela API existente, considerando serviço, barbeiro, expediente, pausas, bloqueios e atendimentos.
- [x] Criação, remarcação e cancelamento pela própria tela, usando POST/PATCH/DELETE existentes.
- [x] Atualização manual e atualização automática periódica sem recarregar a página.
- [x] Ajuste de leitura do expediente para permitir que barbeiros e recepcionistas consultem os profissionais; gravação das regras continua restrita a OWNER/MANAGER/PLATFORM_ADMIN.

**Validação pendente:**
- CI após a implementação (testes, TypeScript, ESLint, Prisma validate e build).
- Homologação com sessão real, banco PostgreSQL e dados de uma unidade.
- Teste visual em celular e desktop, especialmente mês com muitos agendamentos.
- A API atual limita a listagem a 100 agendamentos por consulta; paginação fica como melhoria necessária para unidades com volume maior.
- Não foram aplicadas migrations nem alterado banco de produção.


### Atualização — validação de migrations em PostgreSQL isolado (2026-12-03)

**Implementado na branch `feat/fundacao-plataforma`:**
- [x] CI provisiona PostgreSQL 16 temporário como serviço isolado.
- [x] CI aguarda o banco ficar saudável antes das etapas seguintes.
- [x] Prisma executa `migrate deploy` no banco temporário antes dos testes.
- [x] Teste estrutural verifica a presença do serviço PostgreSQL e da aplicação das migrations.

**Limites desta validação:**
- O banco é descartável e exclusivo da execução do GitHub Actions.
- Nenhum banco de produção ou serviço persistente foi alterado.
- A CI ainda precisa concluir com sucesso no commit mais recente.
- Testes funcionais completos com sessões, isolamento entre unidades e operações concorrentes continuam pendentes.


### Atualização — primeiro teste de integração PostgreSQL (2026-12-03)

**Implementado na branch `feat/fundacao-plataforma`:**
- [x] Teste de integração real com Prisma Client e PostgreSQL.
- [x] Criação isolada de duas organizações e duas unidades temporárias.
- [x] Persistência de clientes, serviços, profissional, expediente e agendamento.
- [x] Verificação de consultas limitadas por `shopId`, sem retornar registros da outra unidade.
- [x] Verificação de que telefone igual pode existir em unidades diferentes.
- [x] Limpeza dos dados criados ao final do teste.
- [x] Proteção contra execução acidental: exige flag explícita e banco local com nome esperado.
- [x] CI executa o teste depois de aplicar migrations no PostgreSQL descartável.

**Ainda não validado:**
- O novo workflow precisa concluir.
- O teste atual comprova persistência e isolamento das consultas por unidade; não substitui testes de autorização HTTP/sessão nem prova sozinho a segurança de todos os serviços.
- Testes de concorrência, sobreposição de agendamentos, remarcação, cancelamento e bloqueios de expediente continuam pendentes.


### Atualização — testes dos serviços de agendamento (2026-12-03)

**Implementado na branch `feat/fundacao-plataforma`:**
- [x] Teste executando os serviços reais de agendamento contra PostgreSQL temporário.
- [x] Validação de conflito entre horários do mesmo profissional.
- [x] Validação de pausa recorrente.
- [x] Validação de agendamento fora do expediente.
- [x] Verificação de horários disponíveis considerando agendamento e pausa.
- [x] Remarcação de agendamento.
- [x] Cancelamento e confirmação dos eventos de auditoria.
- [x] CI executa o teste TypeScript com `tsx` após as migrations.

**Limites:** o teste ainda precisa passar no GitHub Actions. A concorrência simultânea de requisições e a autorização HTTP por sessão/perfil seguem como etapas separadas.


### Atualização — autorização e isolamento por perfil (2026-12-03)

**Implementado na branch `feat/fundacao-plataforma`:**
- [x] Teste da função real `requireTenantContext` com PostgreSQL.
- [x] Rejeição de acesso a outra unidade da mesma organização quando a associação é limitada a uma unidade.
- [x] Rejeição de acesso a outra organização.
- [x] Rejeição de perfil fora da lista de funções autorizadas.
- [x] Rejeição de associação inativa.
- [x] Rejeição de unidade inativa.
- [x] CI executa o teste de autorização após aplicar as migrations.

**Limites:** esta cobertura valida o serviço de autorização por identidade fornecida pelo servidor. O ciclo completo de cookie HttpOnly, login, expiração, revogação e chamadas HTTP autenticadas ainda precisa de testes próprios. Os testes recém-adicionados precisam concluir no CI antes de serem considerados validados.
