// Redirecionamento público: GET /:code  (ex.: http://localhost:8080/abc123)
//
// Implementação: branch feature/redirect-cliques
// Regras (ver docs/API.md):
//   - código inexistente          -> 404 + pages.notFound()
//   - link desativado (isActive)  -> 404 + pages.disabled()
//   - link expirado (expiresAt)   -> 410 + pages.expired()
//   - caso contrário: registra o clique (clickedAt, user-agent, referer)
//     e responde 302 para originalUrl.
const express = require('express');
const { pages } = require('../utils/htmlPages');

const router = express.Router();

// Placeholder: substituir pela implementação real.
router.get('/:code', (req, res) => {
  res.status(404).type('html').send(pages.notFound());
});

module.exports = router;
