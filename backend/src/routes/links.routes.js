// CRUD de links e estatísticas. Todas as rotas exigem login e só enxergam
// os links do próprio usuário (req.user.id).
//
// Implementação: branch feature/links-api
// Contrato completo em docs/API.md. Resumo:
//   GET    /api/links              -> 200 lista dos links do usuário (com total de cliques)
//   POST   /api/links              -> 201 | 400 URL inválida | 409 código em uso
//   GET    /api/links/:id          -> 200 | 404 (inexistente ou de outro usuário)
//   PATCH  /api/links/:id          -> 200 | 400 | 404   (ativar/desativar, expiração, URL)
//   DELETE /api/links/:id          -> 204 | 404
//   GET    /api/links/:id/stats    -> 200 { total, byDay: [{ date, count }], recent: [...] }
const express = require('express');
const { requireAuth } = require('../middlewares/auth');
const HttpError = require('../utils/httpError');

const router = express.Router();

router.use(requireAuth);

// Placeholder: remove ao implementar as rotas acima.
router.use((req, res, next) => {
  next(new HttpError(501, 'Endpoints de links ainda não implementados'));
});

module.exports = router;
