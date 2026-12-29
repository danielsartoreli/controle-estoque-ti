<div align="center">

<img src="./frontend/public/stockos-icon.svg" alt="StockOS Logo" width="76" height="76" />

# StockOS — Controle de Estoque e Inventário de TI

**Plataforma full-stack para gestão patrimonial de TI, rastreabilidade de ativos, movimentações, termos de comodato, monitoramento de impressoras, importação de NF-e e relatórios executivos.**

<p>
  <a href="https://github.com/danielsartoreli/controle-estoque-ti/stargazers">
    <img src="https://img.shields.io/github/stars/danielsartoreli/controle-estoque-ti?style=for-the-badge&logo=github&color=1b1b1b&labelColor=262626" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/danielsartoreli/controle-estoque-ti/network/members">
    <img src="https://img.shields.io/github/forks/danielsartoreli/controle-estoque-ti?style=for-the-badge&logo=git&color=1b1b1b&labelColor=262626" alt="GitHub Forks" />
  </a>
  <a href="https://github.com/danielsartoreli/controle-estoque-ti/issues">
    <img src="https://img.shields.io/github/issues/danielsartoreli/controle-estoque-ti?style=for-the-badge&color=0074e2&labelColor=262626" alt="GitHub Issues" />
  </a>
  <a href="https://github.com/danielsartoreli/controle-estoque-ti/actions/workflows/ci.yml">
    <img src="https://github.com/danielsartoreli/controle-estoque-ti/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI — Testes e build" />
  </a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-198100?style=for-the-badge" alt="Licença MIT" /></a>
</p>

> **[Experimentar a demo online do StockOS](https://danielsartoreli.github.io/controle-estoque-ti/)** — navegue por uma versão de consulta com 25 ativos fictícios, sem cadastro, login, backend ou acesso a dados de produção.  
> Se este projeto ajudou você ou serviu de referência, deixe uma **Star** no repositório ou abra uma **Issue**!

</div>

---

## Conheça o StockOS

Capturas da demonstração funcional, usando exclusivamente dados fictícios.

| Dashboard executivo | Inventário geral |
| :---: | :---: |
| [![Dashboard executivo](./docs/screenshots/dashboard.png)](./docs/screenshots/dashboard.png) | [![Inventário geral](./docs/screenshots/inventario.png)](./docs/screenshots/inventario.png) |
| **Colaboradores & kits** | **Relatórios** |
| [![Colaboradores e kits](./docs/screenshots/colaboradores.png)](./docs/screenshots/colaboradores.png) | [![Relatórios](./docs/screenshots/relatorios.png)](./docs/screenshots/relatorios.png) |

A [demonstração pública](https://danielsartoreli.github.io/controle-estoque-ti/) é uma vitrine estática, somente para consulta. A instalação completa, com autenticação, persistência e operações de estoque, requer o backend e o banco configurados conforme as instruções abaixo.

---

## Tecnologias Utilizadas

### Frontend & Design System
<p>
  <img src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Astryx_Design-1b1b1b?style=for-the-badge&logo=meta&logoColor=white" alt="Astryx Design Neutral Theme" />
  <img src="https://img.shields.io/badge/StyleX-111111?style=for-the-badge&logo=meta&logoColor=white" alt="StyleX" />
  <img src="https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white" alt="Framer Motion" />
  <img src="https://img.shields.io/badge/Recharts-22B5BF?style=for-the-badge&logo=chartdotjs&logoColor=white" alt="Recharts" />
</p>

### Backend & Banco de Dados
<p>
  <img src="https://img.shields.io/badge/Node.js_22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-1b1b1b?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Prisma_ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma" />
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/JWT-1b1b1b?style=for-the-badge&logo=jsonwebtokens&logoColor=white" alt="JWT" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod" />
</p>

### Infraestrutura, Exportação & Testes
<p>
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/Nginx-009639?style=for-the-badge&logo=nginx&logoColor=white" alt="Nginx" />
  <img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" />
  <img src="https://img.shields.io/badge/Testing_Library-E33332?style=for-the-badge&logo=testinglibrary&logoColor=white" alt="Testing Library" />
  <img src="https://img.shields.io/badge/jsPDF-D32F2F?style=for-the-badge&logo=adobeacrobatreader&logoColor=white" alt="jsPDF" />
  <img src="https://img.shields.io/badge/SheetJS_(XLSX)-217346?style=for-the-badge&logo=microsoftexcel&logoColor=white" alt="SheetJS" />
</p>

---

## Arquitetura

```mermaid
flowchart LR
    User["Usuário (Browser)"] --> Frontend["Frontend React 19 + Astryx Neutral<br/>(Vite / Nginx)"]
    Frontend -->|"/api (Proxy + CORS Allowlist)"| Security["Express Security Layer<br/>Headers · Rate Limit · JWT · RBAC"]
    Security --> Routes["Rotas REST<br/>Auth · Users · Inventory · Transfers · Comodatos"]
    Routes --> Prisma["Prisma ORM / SQL Parametrizado"]
    Prisma --> DB[("SQLite / MySQL / PostgreSQL")]
    Security -->|"/api/ai/chat (Proxy + Timeout)"| AI["Provedor IA (Opcional)"]
```

---

## Principais Módulos

| Módulo | Funcionalidades |
| :--- | :--- |
| **Dashboard Executivo** | KPIs financeiros (patrimônio total, capital em campo, estoque e manutenção), gráficos interativos por categoria e departamento. |
| **Inventário Geral** | Cadastro individual e em lote, filtros por categoria/status/busca, saída em lote, devolução, manutenção e troca de equipamento (`swap`). |
| **Colaboradores & Kits** | Visão consolidada por colaborador, valor total do kit alocado, auditoria e histórico de movimentações. |
| **Impressoras** | Agrupamento por filial/setor, gestão de IPs/números de série e suporte a monitoramento SNMP/conectividade. |
| **Relatórios (PDF & Excel)** | Exportação formatada em PDF (`jsPDF` + `autoTable`) e planilhas `.xlsx` com aba de resumo por colaborador. |
| **Importação de NF-e** | Importação em lote via JSON com atualização automática por número de série e saneamento de valores unitários. |
| **Tema Neutro (Light / Dark)** | Integrado ao `@astryxdesign/theme-neutral` (Meta Open Source) com tipografia `Figtree` e alto contraste. |

---

## Segurança Implementada

| Camada | Proteção Aplicada |
| :--- | :--- |
| **Força Bruta & Rate Limit** | Rate limit global (`/api`: `300 req / 15 min`), duplo limite no login (`15` falhas/IP + `5` falhas por `IP + usuário` com normalização IPv6), limite no proxy de IA (`20 req / min`) e limite em operações em lote (`15 req / 15 min`). |
| **Autenticação & RBAC** | JWT com validação de usuário ativo e permissões no banco a cada requisição (revogação imediata), `requireAdmin` para usuários/configurações e `requirePermission` (`registrar` / `gerenciar`) nas rotas de escrita/exclusão. |
| **SQL Injection** | 100% consultas parametrizadas (Prisma ORM e placeholders `?`/`$n` com validação estrita de identificadores). |
| **SSRF, XSS & Injection** | Allowlist estrita de domínio no proxy de IA (`.nvidia.com`), validação estrita de alvos de rede antes de `ping`, allowlist contra *mass assignment* e ausência de `document.write`/`eval`. |
| **Tratamento de erros da API** | Respostas JSON sem detalhes internos, códigos HTTP específicos para falhas de entrada e erros inesperados, logs de falhas sem corpo/credenciais e identificador de correlação `X-Request-Id` gerado pelo servidor. Testes automatizados com falhas simuladas, conforme o [guia OWASP de tratamento de erros](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html). |
| **Headers & Segredos** | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` em HTTPS (Express + Nginx), `x-powered-by`/`server_tokens` desativados, CORS restrito (`CORS_ORIGIN`) e mascaramento de chaves de API. |

---

## Como Executar Localmente

### Pré-requisitos
- **Node.js 22+** e **npm**

### 1. Configurar variáveis de ambiente
```bash
cp .env.example .env
```
Preencha no `.env` (e em `backend/.env` ao rodar fora do Docker) ao menos:
- `JWT_SECRET` (mínimo 32 caracteres)
- `ADMIN_NAME`, `ADMIN_USERNAME` e `ADMIN_PASSWORD` (mínimo 12 caracteres)

### 2. Instalar dependências
```bash
npm install
npm --prefix frontend install
npm --prefix backend install
```

### 3. Preparar o banco, criar admin e carregar dados demo
```bash
npm --prefix backend run start
npm run create-admin
npm run import:nfe
```

### 4. Iniciar o frontend
```bash
npm run dev
```
Acesse `http://localhost:3001/`.

### 5. Executar com Docker Compose
```bash
docker-compose up -d --build
```

---

## Testes e Build

```bash
npm test
npm run build
```

---

## Estatísticas de acesso e privacidade

As estatísticas da demonstração pública (GitHub Pages) são opcionais: a caixa **Permitir estatísticas de visita** vem desmarcada na primeira visita e pode ser desmarcada a qualquer momento. A preferência é salva localmente no navegador; Do Not Track e Global Privacy Control são respeitados. Com autorização, o navegador envia um único registro de visualização ao Umami Cloud (domínio e caminho público fixos, título da página, identificador público do site). O serviço estima localização a partir do IP da conexão e processa o agente de usuário; não enviamos pesquisas, parâmetros da URL, fragmentos, referências, dados de formulários, credenciais ou identificadores de pessoas. A coleta não é incluída no frontend de produção, no backend ou na instalação local. O painel de métricas é privado. O plano Hobby retém os dados por até seis meses; consulte a [política e informações de privacidade do Umami](https://umami.is/privacy-faq).

## Licença

O código original do StockOS está disponível sob a [licença MIT](./LICENSE). Dependências, marcas e demais materiais de terceiros conservam suas respectivas licenças e direitos.

---

## Autor

Desenvolvido por **Daniel Araya**  
[![GitHub](https://img.shields.io/badge/GitHub-danielsartoreli-1b1b1b?style=for-the-badge&logo=github&logoColor=white)](https://github.com/danielsartoreli)
