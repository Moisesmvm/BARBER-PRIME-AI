# BARBER-PRIME-AI — Baseline de segurança e privacidade

**Status:** requisitos obrigatórios antes de produção  
**Data:** 2026-12-02

## Controles obrigatórios

### Identidade e autorização
- Autenticação no servidor com sessões seguras, cookies HttpOnly, Secure e SameSite.
- Autorização por papel e escopo de organização/unidade em cada operação.
- Privilégio mínimo; separar proprietário da plataforma, proprietário da barbearia, gerente, profissional e cliente.
- Proteção contra enumeração de IDs e acesso horizontal entre tenants.
- MFA recomendado para contas administrativas e proprietários.

### Dados e banco
- Validar todas as entradas no servidor.
- Usar consultas parametrizadas/ORM; nunca concatenar SQL com entrada do usuário.
- Transações para operações financeiras e de agenda.
- Restrições e índices no banco para invariantes críticos.
- Backups criptografados e restauração testada.
- Segredos apenas em variáveis de ambiente do servidor; nunca em NEXT_PUBLIC_*.

### Arquivos e imagens
- Bucket privado, nomes aleatórios, limite de tamanho, validação de MIME e conteúdo.
- URLs assinadas de curta duração.
- Remoção de metadados desnecessários quando aplicável.
- Política documentada de retenção e exclusão.
- Consentimento separado para captura, análise e armazenamento de fotos.

### Privacidade e LGPD
- Coletar somente dados necessários à operação.
- Informar finalidade, base legal, retenção e compartilhamentos.
- Disponibilizar meios para acesso, correção e exclusão conforme obrigações legais.
- Não utilizar fotos para reconhecimento/identificação biométrica.
- Não utilizar fotos para treinamento de modelos por padrão.
- Registrar consentimentos e revogações quando essa for a base aplicável.
- Definir processo de resposta a incidentes e solicitações de titulares.

### Operações sensíveis
- Auditoria de mudanças em agenda, caixa, comissões, permissões e dados de clientes.
- Confirmação humana antes de cobrança, publicação, envio em massa ou ação irreversível.
- Rate limit, proteção contra abuso e monitoramento de falhas de autenticação.
- Mensagens e logs não devem expor tokens, senhas, fotos ou dados financeiros completos.

## Critérios de bloqueio de produção

Não publicar como sistema real enquanto faltar qualquer item abaixo:
1. Autenticação e autorização de servidor.
2. Testes automatizados de isolamento entre tenants.
3. Validação de propriedade cruzada de cliente/serviço/profissional/agendamento.
4. Gestão segura de segredos e configuração por ambiente.
5. Política de privacidade, consentimento e retenção para imagens.
6. Backups e teste de restauração.
7. Testes de segurança das rotas críticas.

## Observação

Este documento define requisitos de engenharia. Não substitui avaliação jurídica, teste de invasão ou auditoria independente.
