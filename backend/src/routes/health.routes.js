// Healthcheck usado pelo docker-compose: confirma que a API está de pé e o banco responde.
const express = require('express');
const prisma = require('../lib/prisma');

const router = express.Router();

// GET /api/health -> 200 { status: "ok" } | 503
router.get('/', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'up' });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'down' });
  }
});

module.exports = router;
