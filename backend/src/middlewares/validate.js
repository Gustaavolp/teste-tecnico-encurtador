// Middleware de validação com Zod.
// Uso: router.post('/', validate({ body: meuSchema }), handler)
// Os dados validados (já convertidos/limpos pelo Zod) ficam em:
//   req.body            -> body validado
//   req.validated.query -> query validada (no Express 5 req.query é somente leitura)
//   req.validated.params
// Se a validação falhar, responde 400 com a lista de campos inválidos.
const HttpError = require('../utils/httpError');

function formatIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || null,
    message: issue.message,
  }));
}

function validate(schemas) {
  return (req, res, next) => {
    req.validated = req.validated || {};
    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        return next(HttpError.badRequest('Dados inválidos', formatIssues(result.error.issues)));
      }
      req.validated[part] = result.data;
      if (part === 'body') req.body = result.data;
    }
    return next();
  };
}

module.exports = validate;
