// Cadastro, login e dados do usuário logado.
const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const validate = require('../middlewares/validate');
const { requireAuth, signToken } = require('../middlewares/auth');
const HttpError = require('../utils/httpError');

const router = express.Router();

const registerSchema = z.object({
  name: z.string({ required_error: 'Nome é obrigatório' }).trim().min(2, 'Nome deve ter pelo menos 2 caracteres').max(100),
  email: z.string({ required_error: 'E-mail é obrigatório' }).trim().toLowerCase().email('E-mail inválido'),
  password: z.string({ required_error: 'Senha é obrigatória' }).min(6, 'Senha deve ter pelo menos 6 caracteres').max(100),
});

const loginSchema = z.object({
  email: z.string({ required_error: 'E-mail é obrigatório' }).trim().toLowerCase().email('E-mail inválido'),
  password: z.string({ required_error: 'Senha é obrigatória' }).min(1, 'Senha é obrigatória'),
});

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
}

// POST /api/auth/register -> 201 { user, token } | 400 | 409
router.post('/register', validate({ body: registerSchema }), async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw HttpError.conflict('Já existe uma conta com este e-mail');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { name, email, passwordHash } });

  res.status(201).json({ user: publicUser(user), token: signToken(user) });
});

// POST /api/auth/login -> 200 { user, token } | 400 | 401
router.post('/login', validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!valid) {
    throw HttpError.unauthorized('E-mail ou senha incorretos');
  }

  res.json({ user: publicUser(user), token: signToken(user) });
});

// GET /api/auth/me -> 200 { user } | 401
router.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) {
    throw HttpError.unauthorized('Usuário do token não existe mais');
  }
  res.json({ user: publicUser(user) });
});

module.exports = router;
