const app = require('./app');
const config = require('./config');
const prisma = require('./lib/prisma');

const server = app.listen(config.port, () => {
  console.log(`API ouvindo na porta ${config.port}`);
});

// Encerramento gracioso (docker compose down / Ctrl+C)
async function shutdown(signal) {
  console.log(`${signal} recebido, encerrando...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
