// Erro HTTP com status e detalhes opcionais.
// Uso: throw new HttpError(409, 'Código já está em uso')
// O middleware errorHandler converte para a resposta JSON padrão:
//   { "error": { "status": 409, "message": "Código já está em uso", "details": ... } }
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }

  static badRequest(message = 'Requisição inválida', details) {
    return new HttpError(400, message, details);
  }

  static unauthorized(message = 'Não autenticado') {
    return new HttpError(401, message);
  }

  static forbidden(message = 'Acesso negado') {
    return new HttpError(403, message);
  }

  static notFound(message = 'Recurso não encontrado') {
    return new HttpError(404, message);
  }

  static conflict(message = 'Conflito', details) {
    return new HttpError(409, message, details);
  }

  static gone(message = 'Recurso expirado') {
    return new HttpError(410, message);
  }

  static unprocessable(message = 'Não foi possível processar a requisição', details) {
    return new HttpError(422, message, details);
  }
}

module.exports = HttpError;
