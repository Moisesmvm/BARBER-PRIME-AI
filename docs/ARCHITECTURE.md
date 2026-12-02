# BARBER-PRIME-AI — Arquitetura da plataforma

**Status:** proposta técnica inicial  
**Data:** 2026-12-02  
**Branch:** feat/fundacao-plataforma

## 1. Estado verificado do repositório

A branch contém uma aplicação Next.js 15, React 19 e TypeScript, Tailwind CSS, Prisma 6 e PostgreSQL. Há uma primeira tela de painel com dados explicitamente demonstrativos e um schema Prisma inicial para organizações, barbearias, serviços, clientes e agendamentos.

Ainda não foram encontrados, nos caminhos verificados, middleware de autenticação/autorização nem um cliente Prisma centralizado. O README também declara que autenticação, CRUD, persistência real e testes de domínio ainda não estão implementados/validados.

## 2. Direção arquitetural

- Aplicação web responsiva em Next.js App Router.
- TypeScript estrito nas camadas de interface, domínio e infraestrutura.
- PostgreSQL como fonte de verdade.
- Prisma como camada de acesso a dados.
- Zod na validação de entradas e variáveis de ambiente.
- Regras de negócio no servidor; a interface nunca é autoridade para permissões.
- Integrações externas isoladas por adaptadores e contratos.
- Testes de unidade para regras de domínio e testes de integração para persistência e autorização.

Não introduzir microsserviços na primeira versão. Manter um monólito modular até que métricas reais justifiquem separar serviços.

## 3. Módulos de domínio

1. Identidade e acesso: usuários, sessões, convites, papéis e permissões.
2. SaaS e organizações: organização, plano, assinatura, unidades e limites.
3. Operação da barbearia: profissionais, serviços, disponibilidade e agenda.
4. Relacionamento: clientes, histórico, consentimentos e preferências.
5. Financeiro: caixa, lançamentos, despesas, comissões e relatórios.
6. Estoque: produtos, movimentações e alertas.
7. Fidelização: pontos, pacotes, cupons e campanhas.
8. Consultor visual: consentimento, upload seguro, análise visual e geração de simulações.
9. Inteligência comercial: indicadores, segmentação e recomendações.
10. Comunicação: notificações e integrações WhatsApp/e-mail.
11. Administração da plataforma: suporte, auditoria e gestão SaaS.

Cada módulo deve expor operações explícitas e não acessar diretamente tabelas de outro módulo sem uma fronteira documentada.

## 4. Multi-tenancy obrigatório

Hierarquia inicial: Organization → BarberShop → registros operacionais.

- O contexto da organização e da unidade deve ser obtido a partir da sessão autenticada no servidor.
- Nunca autorizar acesso usando somente organizationId, shopId ou userId enviados pelo navegador.
- Toda consulta e mutação operacional deve incluir o escopo da organização/unidade.
- Relações entre cliente, serviço, profissional e agendamento devem validar que todos pertencem à mesma unidade.
- Criar testes negativos de isolamento entre duas organizações e entre duas unidades.
- Avaliar PostgreSQL Row-Level Security antes de produção como segunda barreira; não tratar RLS como substituto da autorização de aplicação.
- Registros financeiros, imagens e documentos também precisam de escopo de tenant.

## 5. Agenda e consistência

- Guardar instantes em UTC e apresentar horários no fuso configurado pela barbearia.
- Validar duração, expediente, pausas, bloqueios e conflitos no servidor.
- Evitar dupla reserva com transação e mecanismo de concorrência no banco.
- Registrar alterações de status e histórico de reagendamento/cancelamento.
- Não permitir que o modelo de IA decida disponibilidade; a agenda e as regras do backend são a autoridade.

## 6. Consultor visual com IA

Fluxo obrigatório:
1. Explicar finalidade e obter consentimento explícito antes da captura/armazenamento.
2. Validar tipo, tamanho e conteúdo do arquivo no servidor.
3. Armazenar imagens em bucket privado, com URLs temporárias e política de retenção.
4. Analisar somente características visuais relevantes para cabelo/barba; não identificar a pessoa nem inferir atributos sensíveis.
5. Gerar quatro opções de estilo e simulações, claramente marcadas como imagens ilustrativas.
6. Permitir exclusão e revogação do consentimento.
7. Não usar imagens para treinamento por padrão.

A integração deve ser por adaptador de provedor, com limites de custo, timeout, registro de falhas e fallback seguro. Não fixar um fornecedor antes de comparar qualidade, preço, privacidade e termos.

## 7. Integrações e ações externas

WhatsApp, pagamentos, e-mail, armazenamento e IA devem ter interfaces próprias. Segredos ficam somente no servidor. Publicação de conteúdo, cobrança, compra de anúncios e qualquer ação irreversível exigem confirmação humana.

## 8. Observabilidade e qualidade

- Logs estruturados sem dados pessoais desnecessários.
- Identificador de requisição e trilha de auditoria para ações administrativas/financeiras.
- Monitoramento de erros e latência.
- Testes de autorização e isolamento multi-tenant como bloqueadores de release.
- CI executando typecheck, lint, testes, validação Prisma e build.
- Backups e procedimento de restauração testado antes de produção.

## 9. Decisões ainda pendentes

- Provedor e estratégia de autenticação.
- Provedor de armazenamento de imagens.
- Provedor/modelo de geração e edição de imagens.
- WhatsApp oficial e política de mensagens.
- Gateway de pagamento e modelo de assinatura.
- Hospedagem, ambientes e política de backup.
- Regras comerciais de planos, limites e cobrança.

Essas decisões exigem comparação de custo, requisitos legais, disponibilidade e segurança; não devem ser codificadas como suposições.
