// Tratamento centralizado de erros. Toda resposta de erro da API segue o formato:
//   { "error": { "status": 400, "message": "Dados inválidos", "details": [...] } }
const HttpError = require('../utils/httpError');

function notFoundHandler(req, res, next) {
  next(HttpError.notFound(`Rota não encontrada: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let error = err;

  // JSON malformado no corpo da requisição
  if (err.type === 'entity.parse.failed') {
    error = HttpError.badRequest('JSON inválido no corpo da requisição');
  }

  // Erros conhecidos do Prisma
  if (err.code === 'P2002') {
    const fields = err.meta?.target;
    error = HttpError.conflict('Já existe um registro com esse valor único', fields ? { fields } : undefined);
  } else if (err.code === 'P2025') {
    error = HttpError.notFound('Registro não encontrado');
  }

  if (!(error instanceof HttpError)) {
    console.error(err);
    error = new HttpError(500, 'Erro interno do servidor');
  }

  const body = { error: { status: error.status, message: error.message } };
  if (error.details !== undefined) body.error.details = error.details;

  res.status(error.status).json(body);
}

module.exports = { errorHandler, notFoundHandler };
