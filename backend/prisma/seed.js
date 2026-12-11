// Dados de exemplo carregados automaticamente ao subir o backend.
// É idempotente: se o usuário demo já existir, não insere nada de novo
// (assim reiniciar os containers não duplica dados).
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
];

const REFERERS = [null, 'https://www.instagram.com/', 'https://www.google.com/', 'https://t.co/', 'https://www.linkedin.com/'];

// Gerador pseudoaleatório determinístico: o seed gera sempre os mesmos dados
function makeRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// Gera cliques espalhados pelos últimos `days` dias
function buildClicks(linkId, total, days, rand) {
  const now = Date.now();
  const clicks = [];
  for (let i = 0; i < total; i += 1) {
    const daysAgo = Math.floor(rand() * days);
    const offsetMs = Math.floor(rand() * DAY);
    clicks.push({
      linkId,
      clickedAt: new Date(now - daysAgo * DAY - offsetMs),
      userAgent: USER_AGENTS[Math.floor(rand() * USER_AGENTS.length)],
      referer: REFERERS[Math.floor(rand() * REFERERS.length)],
    });
  }
  return clicks;
}

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: 'demo@exemplo.com' } });
  if (existing) {
    console.log('Seed: dados de exemplo já existem, nada a fazer.');
    return;
  }

  console.log('Seed: inserindo dados de exemplo...');
  const rand = makeRandom(42);
  const now = Date.now();

  const demo = await prisma.user.create({
    data: { name: 'Usuário Demo', email: 'demo@exemplo.com', passwordHash: await bcrypt.hash('demo123', 10) },
  });
  const maria = await prisma.user.create({
    data: { name: 'Maria Silva', email: 'maria@exemplo.com', passwordHash: await bcrypt.hash('maria123', 10) },
  });

  const demoLinks = [
    { code: 'natal2026', originalUrl: 'https://www.example.com/campanhas/natal-2026?utm_source=instagram', clicks: 140, days: 14 },
    { code: 'k7Pq2x', originalUrl: 'https://github.com/', clicks: 45, days: 10 },
    {
      code: 'newsletter',
      originalUrl: 'https://www.example.com/newsletter/inscricao',
      clicks: 60,
      days: 20,
      expiresAt: new Date(now + 30 * DAY),
    },
    {
      code: 'blackfriday',
      originalUrl: 'https://www.example.com/campanhas/black-friday-2026',
      clicks: 210,
      days: 25,
      expiresAt: new Date(now - 10 * DAY), // expirado -> 410
    },
    { code: 'antigo', originalUrl: 'https://www.example.com/pagina-antiga', clicks: 12, days: 30, isActive: false }, // desativado
  ];

  for (const item of demoLinks) {
    const link = await prisma.link.create({
      data: {
        code: item.code,
        originalUrl: item.originalUrl,
        expiresAt: item.expiresAt ?? null,
        isActive: item.isActive ?? true,
        userId: demo.id,
        createdAt: new Date(now - item.days * DAY),
      },
    });
    await prisma.click.createMany({ data: buildClicks(link.id, item.clicks, item.days, rand) });
  }

  // Link de outro usuário (para demonstrar que cada um só vê os próprios links)
  const mariaLink = await prisma.link.create({
    data: { code: 'maria-blog', originalUrl: 'https://www.example.org/blog-da-maria', userId: maria.id, createdAt: new Date(now - 7 * DAY) },
  });
  await prisma.click.createMany({ data: buildClicks(mariaLink.id, 25, 7, rand) });

  console.log('Seed: concluído (usuários demo@exemplo.com / demo123 e maria@exemplo.com / maria123).');
}

main()
  .catch((err) => {
    console.error('Seed falhou:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
