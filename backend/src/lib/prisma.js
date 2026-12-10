// Instância única do Prisma Client compartilhada por toda a aplicação.
// Nos testes, este módulo é substituído por um mock (jest.mock('../src/lib/prisma')).
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

module.exports = prisma;
