// Configurações centralizadas, lidas das variáveis de ambiente (ver .env.example).
const config = {
  port: Number(process.env.PORT) || 8080,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-somente-para-desenvolvimento',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || 'http://localhost:8080').replace(/\/+$/, ''),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
};

module.exports = config;
