// Utilitários para os códigos curtos dos links.
const crypto = require('crypto');

const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

// Códigos personalizados aceitos: 3 a 32 caracteres, letras, números, "-" e "_"
const CODE_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;

// Códigos que não podem ser usados porque conflitam com rotas da aplicação
const RESERVED_CODES = new Set(['api', 'health', 'favicon.ico', 'robots.txt', 'login', 'register']);

// Gera um código aleatório (ex.: "aB3x9Z"). Não garante unicidade:
// quem chama deve verificar no banco e tentar de novo se já existir.
function generateCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

function isReservedCode(code) {
  return RESERVED_CODES.has(String(code).toLowerCase());
}

module.exports = { generateCode, isReservedCode, CODE_REGEX, RESERVED_CODES };
