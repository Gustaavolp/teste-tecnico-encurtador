// CRUD de links e estatísticas. Todas as rotas exigem login e só enxergam
// os links do próprio usuário (req.user.id). Contrato completo em docs/API.md.
//   GET    /api/links              -> 200 { links } (com total de cliques)
//   POST   /api/links              -> 201 { link } | 400 | 409 código em uso | 429
//   GET    /api/links/:id          -> 200 { link } | 400 | 404
//   PATCH  /api/links/:id          -> 200 { link } | 400 | 404
//   DELETE /api/links/:id          -> 204 | 400 | 404
//   GET    /api/links/:id/stats    -> 200 { link, total, days, byDay, topReferers, recent }
const express = require('express');
const { z } = require('zod');
const { rateLimit } = require('express-rate-limit');
const prisma = require('../lib/prisma');
const validate = require('../middlewares/validate');
const { requireAuth } = require('../middlewares/auth');
const HttpError = require('../utils/httpError');
const { CODE_REGEX } = require('../utils/code');
const { serializeLink, findOwnLink, createLink, getLinkStats, withClicksCount } = require('../services/links.service');

const router = express.Router();

router.use(requireAuth);

// ---------- Schemas ----------
function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const originalUrlSchema = z
  .string({ required_error: 'URL é obrigatória', invalid_type_error: 'URL deve ser um texto' })
  .trim()
  .max(2048, 'URL deve ter no máximo 2048 caracteres')
  .url('URL inválida')
  .refine(isHttpUrl, 'URL deve começar com http:// ou https://');

const expiresAtSchema = z
  .null()
  .or(z.coerce.date({ errorMap: () => ({ message: 'Data de expiração inválida (use ISO 8601)' }) }));

const createSchema = z.object({
  originalUrl: originalUrlSchema,
  customCode: z
    .string({ invalid_type_error: 'Código deve ser um texto' })
    .trim()
    .regex(CODE_REGEX, 'Código deve ter de 3 a 32 caracteres: letras, números, "-" ou "_"')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  expiresAt: expiresAtSchema
    .optional()
    .refine((date) => !date || date > new Date(), 'Data de expiração deve estar no futuro'),
});

const updateSchema = z
  .object({
    originalUrl: originalUrlSchema.optional(),
    isActive: z.boolean({ invalid_type_error: 'isActive deve ser true ou false' }).optional(),
    expiresAt: expiresAtSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Informe pelo menos um campo: originalUrl, isActive ou expiresAt');

const idParamsSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'id deve ser um número' })
    .int('id deve ser um número inteiro')
    .positive('id deve ser positivo'),
});

const statsQuerySchema = z.object({
  days: z.coerce
    .number({ invalid_type_error: 'days deve ser um número' })
    .int('days deve ser um número inteiro')
    .min(1, 'days deve ser no mínimo 1')
    .max(365, 'days deve ser no máximo 365')
    .default(30),
});

// ---------- Rate limit (diferencial): 10 criações por minuto por usuário ----------
const createLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `user:${req.user.id}`,
  validate: { trustProxy: false, xForwardedForHeader: false },
  handler: (req, res, next) => {
    next(new HttpError(429, 'Limite de 10 links por minuto atingido. Aguarde um pouco e tente novamente.'));
  },
});

// ---------- Rotas ----------
router.get('/', async (req, res) => {
  const links = await prisma.link.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    include: withClicksCount,
  });
  res.json({ links: links.map((link) => serializeLink(link)) });
});

router.post('/', createLimiter, validate({ body: createSchema }), async (req, res) => {
  const link = await createLink(req.user.id, req.body);
  res.status(201).json({ link });
});

router.get('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  const link = await findOwnLink(req.validated.params.id, req.user.id);
  res.json({ link: serializeLink(link) });
});

router.patch('/:id', validate({ params: idParamsSchema, body: updateSchema }), async (req, res) => {
  const { id } = req.validated.params;
  await findOwnLink(id, req.user.id);

  const updated = await prisma.link.update({
    where: { id },
    data: req.body,
    include: withClicksCount,
  });
  res.json({ link: serializeLink(updated) });
});

router.delete('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  const { id } = req.validated.params;
  await findOwnLink(id, req.user.id);
  await prisma.link.delete({ where: { id } });
  res.status(204).end();
});

router.get('/:id/stats', validate({ params: idParamsSchema, query: statsQuerySchema }), async (req, res) => {
  const link = await findOwnLink(req.validated.params.id, req.user.id);
  const stats = await getLinkStats(link, req.validated.query.days);
  res.json(stats);
});

module.exports = router;
