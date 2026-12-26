# StockOS — Gestão de Ativos e Inventário de TI

[![Stars](https://img.shields.io/github/stars/danielsartoreli/controle-estoque-ti?style=flat-square)](https://github.com/danielsartoreli/controle-estoque-ti/stargazers)
[![Forks](https://img.shields.io/github/forks/danielsartoreli/controle-estoque-ti?style=flat-square)](https://github.com/danielsartoreli/controle-estoque-ti/network/members)
[![Issues](https://img.shields.io/github/issues/danielsartoreli/controle-estoque-ti?style=flat-square)](https://github.com/danielsartoreli/controle-estoque-ti/issues)
![React 19](https://img.shields.io/badge/React-19-1b1b1b?style=flat-square)
![Astryx Theme Neutral](https://img.shields.io/badge/Design-Astryx%20Neutral-1b1b1b?style=flat-square)
![TypeScript](https://img.shields.io/badge/Backend-Express%20%2B%20Prisma-1b1b1b?style=flat-square)

> **Demo online:** _adicione aqui o link da sua demo (ex.: Vercel / Render) após publicar._  
> Se este projeto te ajudou ou serviu de referência, deixe uma **Star** no repositório ou abra uma **Issue** com sugestões!

Sistema completo para controle patrimonial de TI, rastreabilidade de ativos, movimentações, termos de comodato, monitoramento de impressoras, importação de NF-e e relatórios executivos (PDF/Excel).

---

## Stack Principal

- **Frontend (`frontend/`):** React 19, Vite, Tailwind CSS v4, Framer Motion, Recharts, jsPDF, SheetJS (`xlsx`)
- **Design System:** [Astryx Design](https://github.com/meta/astryx) (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`) com paleta monocromática neutra (`light` e `dark`) e tipografia `Figtree`
- **Backend (`backend/`):** Node.js, Express, TypeScript, Prisma ORM (SQLite/MySQL/PostgreSQL), JWT, bcryptjs, `express-rate-limit`, Zod
- **Testes:** Vitest + React Testing Library
- **Infraestrutura:** Docker, Nginx & Docker Compose

## Funcionalidades

- **Dashboard e Métricas:** visão geral por categoria, status, capital alocado em campo/estoque e custos de manutenção.
- **Inventário e Movimentações:** cadastro individual e em lote, alocação/devolução, trocas de equipamento (`swap`) e histórico por colaborador.
- **Termos de Comodato:** emissão e impressão A4 de termos de responsabilidade.
- **Impressoras e Monitoramento:** organização por filial/setor, importação CSV/Excel e suporte a verificação de conectividade/SNMP.
- **Notas Fiscais (NF-e):** importação em lote via JSON demonstrativo (`backend/data/notas_fiscais.json`).
- **Relatórios:** exportação para PDF e Excel (`.xlsx`) com resumo por colaborador.
- **Assistente IA opcional:** proxy server-side configurável (chaves mascaradas e restritas a administradores).

## Como Executar Localmente

### Pré-requisitos
- Node.js 22+
- npm

### 1. Configurar variáveis de ambiente
Copie `.env.example` para `.env` (e `backend/.env` ao rodar fora do Docker) e preencha ao menos `JWT_SECRET` (mínimo 32 caracteres) e as credenciais do administrador inicial (`ADMIN_NAME`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` com 12+ caracteres).

```bash
cp .env.example .env
```

### 2. Instalar dependências
```bash
npm --prefix frontend install
npm --prefix backend install
```

### 3. Preparar o banco e criar o administrador
```bash
npm --prefix backend run start
npm --prefix backend run create-admin
# Opcional: importar notas fiscais fictícias de demonstração
npm --prefix backend run import:nfe
```

### 4. Iniciar o frontend
```bash
npm --prefix frontend run dev
```
Acesse `http://localhost:3001/`.

### 5. Executar com Docker Compose
```bash
docker-compose up -d --build
```

## Testes e Build

```bash
npm test
npm --prefix frontend run build
```

## Segurança

- **Anti-força bruta e Rate Limiting em camadas:**
  - Global da API (`/api`): `300 req / 15 min` por IP.
  - Login (`/api/auth/login`): duplo limite (`15` falhas/IP + `5` falhas por `IP + usuário` em 15 min) e respostas uniformes contra enumeração de contas.
  - Proxy de IA (`/api/ai/chat`): `20 req / min` + timeout de 15s + validação estrita de mensagens e modelo.
  - Operações em lote (`/bulk`, `/import-nfe`, `/fix-batch-prices`): `15 req / 15 min` e teto máximo de registros por requisição.
- **Autenticação e RBAC:** validação de usuário ativo e permissões no banco a cada requisição autenticada (revogação imediata), `requireAdmin` para gestão de usuários/configurações e `requirePermission` (`registrar`/`gerenciar`) nas rotas de escrita/exclusão.
- **Proteção contra SQL Injection, SSRF, XSS e Argument Injection:**
  - Queries 100% parametrizadas (Prisma ORM e placeholders `?`/`$n` com validação de identificadores).
  - Allowlist estrita de domínio contra SSRF no proxy de IA (`.nvidia.com`).
  - Validação estrita de alvos de rede antes de comandos de diagnóstico (`ping`).
  - Proteção contra mass assignment (allowlist de campos), sem `document.write` nem `eval`.
- **Headers HTTP & Segredos:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` em HTTPS (Express + Nginx), `x-powered-by`/`server_tokens` desativados, CORS por allowlist (`CORS_ORIGIN`) e mascaramento da `apiKey` (nunca exposta em texto plano).
- **Dados públicos limpos:** nenhum `.env`, banco de produção ou dado corporativo real é versionado; todos os seeds e NF-es são fictícios.
