# Encurtador de URLs com Estatísticas

> Teste técnico Full Stack com Docker — **Proposta 3: Encurtador de URLs com estatísticas**

## 👥 Integrantes

- **Gustavo Liebl Pereira** — [@Gustaavolp](https://github.com/Gustaavolp)
- **Matheus Pereira** — [@Matheus-Pereira-Silva](https://github.com/Matheus-Pereira-Silva)
- **Paulo Weinberg**

**Proposta escolhida:** 3 — Encurtador de URLs com estatísticas

## 📌 O problema

Uma equipe de marketing precisa de **links curtos para campanhas** e quer saber **quantas pessoas clicaram** em cada um, quando e de onde vieram.

## ✅ Funcionalidades

- Cadastro e login (JWT); cada usuário vê **apenas os próprios links**.
- Criação de link curto a partir de uma URL longa, com **código gerado** (ex.: `aB3x9Z`) ou **personalizado** (ex.: `natal2026`).
- `http://localhost:8080/<codigo>` **redireciona (302)** para a URL original.
- Cada clique registra **data/hora, navegador (user-agent) e origem (referer)**.
- Painel com a lista de links, total de cliques e **gráfico de cliques por dia** de cada link.

### Regras de negócio

| Regra | Comportamento |
|---|---|
| Código único | Código personalizado já usado → **409** |
| URL válida | Só `http://` ou `https://` → senão **400** |
| Expiração | Link com data de expiração vencida → **410** + página amigável |
| Desativação | O dono pode desativar o link sem apagar (não redireciona mais) |
| Isolamento | Link de outro usuário → **404** |

## 🛠️ Tecnologias

| Camada | Tecnologia | Por quê |
|---|---|---|
| Backend | Node.js 20 + Express 5 | Simples, conhecida por todo o grupo; Express 5 trata erros assíncronos nativamente |
| ORM / Migrations | Prisma 6 | Schema declarativo, migrations versionadas e aplicadas automaticamente no start |
| Validação | Zod | Valida o corpo das requisições e gera mensagens de erro por campo |
| Autenticação | JWT + bcrypt | Login sem estado no servidor; senhas guardadas com hash |
| Banco | PostgreSQL 16 | Relacional, robusto, ótimo para agregações (cliques por dia) |
| Frontend | React 18 + Vite | Componentes reutilizáveis e build rápido |
| Servidor web | nginx | Serve o build do React e faz proxy de `/api` para o backend (sem CORS) |
| Testes | Jest + Supertest | Testa as rotas HTTP sem precisar subir servidor nem banco |
| Infra | Docker + Docker Compose | Ambiente inteiro sobe com um comando |

## 🚀 Como rodar

Pré-requisito: **apenas Docker** (Docker Desktop no Windows/Mac).

```bash
git clone https://github.com/Gustaavolp/teste-tecnico-encurtador.git
cd teste-tecnico-encurtador
docker compose up --build
```

Aguarde aparecer `API ouvindo na porta 8080` no log. Na primeira subida o backend **cria as tabelas (migrations) e carrega os dados de exemplo (seed)** automaticamente.

| Serviço | URL |
|---|---|
| Frontend | http://localhost:3000 |
| API | http://localhost:8080/api |
| Healthcheck | http://localhost:8080/api/health |
| Links curtos | http://localhost:8080/<codigo> (ex.: http://localhost:8080/natal2026) |

> O arquivo `.env` é **opcional**: o `docker-compose.yml` já tem valores padrão. Para mudar portas/senhas: `cp .env.example .env` e edite.

Comandos úteis:

```bash
docker compose down        # para os containers (os dados ficam no volume)
docker compose down -v     # para e APAGA os dados (o seed roda de novo na próxima subida)
docker compose logs -f backend
```

## 🔑 Usuários de teste

| E-mail | Senha | Observação |
|---|---|---|
| demo@exemplo.com | demo123 | 5 links com cliques: ativo, personalizado, com validade futura, **expirado** (`blackfriday`) e **desativado** (`antigo`) |
| maria@exemplo.com | maria123 | 1 link (`maria-blog`), para conferir que um usuário não vê os links do outro |

## 📡 Endpoints

Contrato completo (corpos, respostas e códigos de erro): **[docs/API.md](docs/API.md)**

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/health` | — | Saúde da API e do banco |
| POST | `/api/auth/register` | — | Cadastro |
| POST | `/api/auth/login` | — | Login |
| GET | `/api/auth/me` | 🔒 | Usuário logado |
| GET | `/api/links` | 🔒 | Lista os links do usuário |
| POST | `/api/links` | 🔒 | Cria link curto |
| GET | `/api/links/:id` | 🔒 | Detalhe de um link |
| PATCH | `/api/links/:id` | 🔒 | Ativa/desativa, altera expiração ou URL |
| DELETE | `/api/links/:id` | 🔒 | Exclui link |
| GET | `/api/links/:id/stats?days=30` | 🔒 | Total, cliques por dia, origens, últimos cliques |
| GET | `/:code` | — | Redireciona (302) / 404 / 410 |

## 🏗️ Arquitetura

```mermaid
flowchart LR
    U[Navegador] -->|http://localhost:3000| F[frontend<br/>nginx + React]
    F -->|/api/* proxy| B[backend<br/>Node + Express]
    U -->|http://localhost:8080/codigo<br/>redirect 302| B
    B -->|Prisma| D[(db<br/>PostgreSQL 16)]
    D --- V[[volume db_data]]
```

- `db` tem healthcheck (`pg_isready`); `backend` só sobe quando o banco está saudável (`depends_on: condition: service_healthy`).
- `backend` tem healthcheck em `/api/health`; `frontend` só sobe quando a API está saudável.
- Ao iniciar, o backend roda `prisma migrate deploy` → `seed` (idempotente) → API.

## 🗃️ Modelo de dados

```mermaid
erDiagram
    users ||--o{ links : "possui"
    links ||--o{ clicks : "recebe"

    users {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        timestamp created_at
    }
    links {
        int id PK
        varchar code UK
        varchar original_url
        boolean is_active
        timestamp expires_at "nulo = não expira"
        int user_id FK
        timestamp created_at
        timestamp updated_at
    }
    clicks {
        int id PK
        int link_id FK
        timestamp clicked_at
        varchar user_agent
        varchar referer
    }
```

Schema: [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma) · Migrations: [`backend/prisma/migrations`](backend/prisma/migrations) · Seed: [`backend/prisma/seed.js`](backend/prisma/seed.js)

## 🧪 Testes

Os testes usam Jest + Supertest com o Prisma mockado (não precisam de banco).

```bash
# com os containers rodando
docker compose exec backend npm test
```

## 📁 Estrutura

```
.
├── docker-compose.yml
├── .env.example
├── docs/API.md
├── backend/
│   ├── Dockerfile
│   ├── prisma/ (schema, migrations, seed)
│   ├── src/
│   │   ├── app.js / server.js / config.js
│   │   ├── middlewares/ (auth, validate, errorHandler)
│   │   ├── routes/ (health, auth, links, redirect)
│   │   └── utils/ (httpError, code, htmlPages)
│   └── tests/
└── frontend/
    ├── Dockerfile / nginx.conf
    └── src/ (api.js, AuthContext, components/, pages/)
```

## 🤝 Divisão de tarefas

| Tarefa | Responsável | Branch |
|---|---|---|
| Estrutura do repositório, Docker, compose, healthchecks, `.env.example` | Gustavo Liebl Pereira | `feature/infra-base` |
| Modelagem do banco, migrations e seed | Gustavo Liebl Pereira | `feature/infra-base` |
| Base da API: erros padronizados, validação, autenticação JWT + testes | Gustavo Liebl Pereira | `feature/infra-base` |
| Base do frontend (login, cadastro, rota protegida, cliente da API) | Gustavo Liebl Pereira | `feature/infra-base` |
| API de links: CRUD, validações (URL http/https, código único/reservado, expiração), estatísticas por dia/referer e rate limit + testes | Matheus Pereira | `feature/links-api` |
| Redirecionamento `GET /:code` (302/404/410), registro de cliques (user-agent, referer) + testes | Matheus Pereira | `feature/redirect-cliques` |

Fluxo de trabalho: nenhuma alteração direta na `main`; cada tarefa em uma branch → Pull Request → revisão de outro integrante → merge. Tarefas acompanhadas nas Issues do GitHub.
