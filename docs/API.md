# Contrato da API

Base: `http://localhost:8080/api` (ou `http://localhost:3000/api` pelo proxy do frontend).

Rotas marcadas com 🔒 exigem o header `Authorization: Bearer <token>` (token recebido no login/cadastro).

## Formato de erro (todas as rotas)

```json
{
  "error": {
    "status": 400,
    "message": "Dados inválidos",
    "details": [{ "field": "originalUrl", "message": "URL deve começar com http:// ou https://" }]
  }
}
```

| Status | Quando |
|---|---|
| 400 | Corpo/parâmetros inválidos (validação Zod) ou JSON malformado |
| 401 | Sem token, token inválido/expirado, login incorreto |
| 404 | Recurso inexistente **ou pertencente a outro usuário** (não revelamos que existe) |
| 409 | Valor único já usado (e-mail, código personalizado) |
| 410 | Link curto expirado (no redirecionamento) |
| 429 | Limite de criação de links por minuto excedido (diferencial) |
| 501 | Rota ainda não implementada (temporário) |

## Objeto `Link` devolvido pela API

```json
{
  "id": 1,
  "code": "natal2026",
  "shortUrl": "http://localhost:8080/natal2026",
  "originalUrl": "https://www.example.com/campanhas/natal-2026",
  "isActive": true,
  "expiresAt": null,
  "status": "active",
  "clicksCount": 140,
  "createdAt": "2026-11-26T18:00:00.000Z",
  "updatedAt": "2026-11-26T18:00:00.000Z"
}
```

`status` é calculado: `"inactive"` se `isActive = false`; senão `"expired"` se `expiresAt` já passou; senão `"active"`.
`shortUrl` = `PUBLIC_BASE_URL` + `/` + `code`.

---

## Saúde

| Método | Rota | Resposta |
|---|---|---|
| GET | `/api/health` | 200 `{ "status": "ok", "database": "up" }` · 503 se o banco cair |

## Autenticação ✅ implementado

| Método | Rota | Corpo | Respostas |
|---|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` | 201 `{ user, token }` · 400 · 409 e-mail já cadastrado |
| POST | `/api/auth/login` | `{ email, password }` | 200 `{ user, token }` · 400 · 401 |
| GET 🔒 | `/api/auth/me` | — | 200 `{ user }` · 401 |

Regras: nome 2–100 caracteres; e-mail válido (normalizado para minúsculas); senha ≥ 6 caracteres.

## Links 🔒 ✅ implementado

| Método | Rota | Corpo / Query | Respostas |
|---|---|---|---|
| GET | `/api/links` | — | 200 `{ links: Link[] }` (só os do usuário, mais recentes primeiro) |
| POST | `/api/links` | `{ originalUrl, customCode?, expiresAt? }` | 201 `{ link }` · 400 · 409 código em uso · 429 |
| GET | `/api/links/:id` | — | 200 `{ link }` · 404 |
| PATCH | `/api/links/:id` | `{ isActive?, expiresAt?, originalUrl? }` (pelo menos 1) | 200 `{ link }` · 400 · 404 |
| DELETE | `/api/links/:id` | — | 204 · 404 |
| GET | `/api/links/:id/stats` | `?days=30` (1–365) | 200 (abaixo) · 400 · 404 |

Validações:
- `originalUrl`: obrigatória, URL válida com protocolo `http` ou `https`, até 2048 caracteres → senão **400**.
- `customCode` (opcional): regex `^[a-zA-Z0-9_-]{3,32}$` → senão **400**; já usado por qualquer usuário ou reservado (`api`, `health`, ...; ver `src/utils/code.js`) → **409**.
- Sem `customCode`: gerar com `generateCode()` (6 caracteres) e tentar de novo em caso de colisão.
- `expiresAt` (opcional, ISO 8601 ou `null`): se informado na criação, deve estar no futuro → senão **400**.
- `:id` deve ser inteiro positivo → senão **400**; link de outro usuário → **404**.

Resposta de `/stats`:

```json
{
  "link": { "...": "objeto Link" },
  "total": 140,
  "days": 30,
  "byDay": [
    { "date": "2026-11-11", "count": 0 },
    { "date": "2026-11-12", "count": 7 }
  ],
  "topReferers": [{ "referer": "https://www.instagram.com/", "count": 31 }, { "referer": null, "count": 25 }],
  "recent": [{ "clickedAt": "2026-12-10T14:03:00.000Z", "userAgent": "Mozilla/5.0 ...", "referer": null }]
}
```

- `byDay` contém **todos** os dias do período (inclusive os com 0 cliques), em ordem crescente, agrupados no fuso `America/Sao_Paulo`.
- `recent`: últimos 10 cliques.

## Redirecionamento público

`GET http://localhost:8080/:code`

| Situação | Resposta |
|---|---|
| Link ativo e não expirado | Registra o clique (data/hora, `User-Agent`, `Referer`) e responde **302** `Location: originalUrl` |
| Código inexistente | **404** + página HTML amigável (`pages.notFound()`) |
| Link desativado pelo dono | **404** + página HTML (`pages.disabled()`) |
| Link expirado | **410** + página HTML (`pages.expired()`) |

O 302 deve ter `Cache-Control: no-store` para o navegador não guardar o redirecionamento e todo clique ser contado.
