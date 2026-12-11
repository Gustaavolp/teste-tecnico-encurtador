// Redirecionamento público: GET /:code  (ex.: http://localhost:8080/abc123)
// Regras (ver docs/API.md):
//   - código inexistente          -> 404 + pages.notFound()
//   - link desativado (isActive)  -> 404 + pages.disabled()
//   - link expirado (expiresAt)   -> 410 + pages.expired()
//   - caso contrário: registra o clique (clickedAt, user-agent, referer)
//     e responde 302 para originalUrl, com Cache-Control: no-store.
const express = require('express');
const prisma = require('../lib/prisma');
const { pages } = require('../utils/htmlPages');
const { CODE_REGEX, isReservedCode } = require('../utils/code');

const router = express.Router();

function truncate(value, max) {
  if (!value) return null;
  return value.length > max ? value.slice(0, max) : value;
}

function sendPage(res, status, html) {
  res.status(status).set('Cache-Control', 'no-store').type('html').send(html);
}

router.get('/:code', async (req, res) => {
  const { code } = req.params;

  // Código com formato impossível ou reservado: nem consulta o banco
  if (!CODE_REGEX.test(code) || isReservedCode(code)) {
    return sendPage(res, 404, pages.notFound());
  }

  const link = await prisma.link.findUnique({ where: { code } });
  if (!link) return sendPage(res, 404, pages.notFound());
  if (!link.isActive) return sendPage(res, 404, pages.disabled());
  if (link.expiresAt && new Date(link.expiresAt) <= new Date()) {
    return sendPage(res, 410, pages.expired());
  }

  // Falha ao registrar o clique não pode impedir o redirecionamento
  try {
    await prisma.click.create({
      data: {
        linkId: link.id,
        userAgent: truncate(req.get('user-agent'), 512),
        referer: truncate(req.get('referer'), 2048),
      },
    });
  } catch (err) {
    console.error(`Falha ao registrar clique do link ${link.code}:`, err);
  }

  res.set('Cache-Control', 'no-store');
  return res.redirect(302, link.originalUrl);
});

module.exports = router;
