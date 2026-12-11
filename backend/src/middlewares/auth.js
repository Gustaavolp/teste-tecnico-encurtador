// Middleware de autenticação JWT.
// Espera o header: Authorization: Bearer <token>
// Em caso de sucesso preenche req.user = { id, email, name }.
const jwt = require('jsonwebtoken');
const config = require('../config');
const HttpError = require('../utils/httpError');

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, name: user.name }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(HttpError.unauthorized('Token de autenticação ausente'));
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: Number(payload.sub), email: payload.email, name: payload.name };
    return next();
  } catch (err) {
    return next(HttpError.unauthorized('Token inválido ou expirado'));
  }
}

module.exports = { requireAuth, signToken };
