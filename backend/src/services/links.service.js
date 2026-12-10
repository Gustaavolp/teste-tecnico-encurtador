// Regras de negócio dos links: serialização no formato do contrato (docs/API.md),
// criação com código gerado/personalizado e estatísticas de cliques.
const prisma = require('../lib/prisma');
const config = require('../config');
const HttpError = require('../utils/httpError');
const { generateCode, isReservedCode } = require('../utils/code');

const DAY_MS = 24 * 60 * 60 * 1000;
const STATS_TIME_ZONE = 'America/Sao_Paulo';
const MAX_CODE_ATTEMPTS = 5;

// Formata uma data como YYYY-MM-DD no fuso de São Paulo
const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: STATS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toDayKey(date) {
  return dayFormatter.format(date);
}

// "inactive" > "expired" > "active"
function linkStatus(link, now = new Date()) {
  if (!link.isActive) return 'inactive';
  if (link.expiresAt && new Date(link.expiresAt) <= now) return 'expired';
  return 'active';
}

// Monta o objeto Link do contrato. clicksCount pode vir explícito ou de include._count.
function serializeLink(link, clicksCount) {
  const count = clicksCount ?? link._count?.clicks ?? 0;
  return {
    id: link.id,
    code: link.code,
    shortUrl: `${config.publicBaseUrl}/${link.code}`,
    originalUrl: link.originalUrl,
    isActive: link.isActive,
    expiresAt: link.expiresAt ?? null,
    status: linkStatus(link),
    clicksCount: count,
    createdAt: link.createdAt,
    updatedAt: link.updatedAt,
  };
}

const withClicksCount = { _count: { select: { clicks: true } } };

// Busca um link do usuário; 404 se não existir ou for de outra pessoa.
async function findOwnLink(id, userId) {
  const link = await prisma.link.findFirst({ where: { id, userId }, include: withClicksCount });
  if (!link) throw HttpError.notFound('Link não encontrado');
  return link;
}

async function codeIsTaken(code) {
  if (isReservedCode(code)) return true;
  const existing = await prisma.link.findUnique({ where: { code } });
  return Boolean(existing);
}

async function generateUniqueCode() {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const code = generateCode();
    // eslint-disable-next-line no-await-in-loop
    if (!(await codeIsTaken(code))) return code;
  }
  throw new HttpError(503, 'Não foi possível gerar um código único, tente novamente');
}

async function createLink(userId, { originalUrl, customCode, expiresAt }) {
  let code;
  if (customCode) {
    if (await codeIsTaken(customCode)) throw HttpError.conflict('Este código já está em uso');
    code = customCode;
  } else {
    code = await generateUniqueCode();
  }

  try {
    const link = await prisma.link.create({
      data: { code, originalUrl, expiresAt: expiresAt ?? null, userId },
    });
    return serializeLink(link, 0);
  } catch (err) {
    // Corrida: outro usuário gravou o mesmo código entre a verificação e o insert
    if (err.code === 'P2002') throw HttpError.conflict('Este código já está em uso');
    throw err;
  }
}

// Lista de dias (YYYY-MM-DD) do período, do mais antigo até hoje, no fuso de SP
function buildDayRange(days, now) {
  const keys = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    keys.push(toDayKey(new Date(now.getTime() - i * DAY_MS)));
  }
  return keys;
}

async function getLinkStats(link, days, now = new Date()) {
  const dayKeys = buildDayRange(days, now);
  // Margem de 1 dia para cobrir o início do primeiro dia no fuso de SP
  const since = new Date(now.getTime() - (days + 1) * DAY_MS);

  const [total, periodClicks, refererGroups, recent] = await Promise.all([
    prisma.click.count({ where: { linkId: link.id } }),
    prisma.click.findMany({
      where: { linkId: link.id, clickedAt: { gte: since } },
      select: { clickedAt: true },
    }),
    prisma.click.groupBy({
      by: ['referer'],
      where: { linkId: link.id },
      _count: { _all: true },
    }),
    prisma.click.findMany({
      where: { linkId: link.id },
      orderBy: { clickedAt: 'desc' },
      take: 10,
      select: { clickedAt: true, userAgent: true, referer: true },
    }),
  ]);

  const counts = new Map(dayKeys.map((key) => [key, 0]));
  for (const click of periodClicks) {
    const key = toDayKey(new Date(click.clickedAt));
    if (counts.has(key)) counts.set(key, counts.get(key) + 1);
  }

  const topReferers = refererGroups
    .map((group) => ({ referer: group.referer ?? null, count: group._count._all }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    link: serializeLink(link),
    total,
    days,
    byDay: dayKeys.map((date) => ({ date, count: counts.get(date) })),
    topReferers,
    recent,
  };
}

module.exports = {
  serializeLink,
  linkStatus,
  toDayKey,
  findOwnLink,
  createLink,
  getLinkStats,
  withClicksCount,
};
