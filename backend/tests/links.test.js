// Testes do CRUD de links e das estatísticas (Prisma mockado, sem banco).
jest.mock('../src/lib/prisma', () => ({
  link: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  click: {
    count: jest.fn(),
    findMany: jest.fn(),
    groupBy: jest.fn(),
  },
}));

const request = require('supertest');
const prisma = require('../src/lib/prisma');
const app = require('../src/app');
const { signToken } = require('../src/middlewares/auth');
const { toDayKey } = require('../src/services/links.service');

const user = { id: 1, name: 'Usuário Teste', email: 'teste@exemplo.com' };
const auth = (u = user) => ({ Authorization: `Bearer ${signToken(u)}` });

function fakeLink(overrides = {}) {
  return {
    id: 10,
    code: 'abc123',
    originalUrl: 'https://www.example.com/pagina',
    isActive: true,
    expiresAt: null,
    createdAt: new Date('2026-12-01T12:00:00Z'),
    updatedAt: new Date('2026-12-01T12:00:00Z'),
    userId: user.id,
    _count: { clicks: 3 },
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('GET /api/links', () => {
  it('exige token (401 sem Authorization)', async () => {
    const res = await request(app).get('/api/links');
    expect(res.status).toBe(401);
    expect(prisma.link.findMany).not.toHaveBeenCalled();
  });

  it('lista só os links do usuário, mais recentes primeiro, com clicksCount e status', async () => {
    prisma.link.findMany.mockResolvedValue([fakeLink(), fakeLink({ id: 11, code: 'velho', isActive: false })]);

    const res = await request(app).get('/api/links').set(auth());

    expect(res.status).toBe(200);
    expect(prisma.link.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 1 }, orderBy: { createdAt: 'desc' } }),
    );
    expect(res.body.links).toHaveLength(2);
    expect(res.body.links[0]).toMatchObject({
      code: 'abc123',
      shortUrl: 'http://localhost:8080/abc123',
      clicksCount: 3,
      status: 'active',
    });
    expect(res.body.links[1].status).toBe('inactive');
  });
});

describe('POST /api/links', () => {
  it.each(['ftp://x', 'abc', 'javascript:alert(1)'])('rejeita URL inválida "%s" com 400', async (originalUrl) => {
    const res = await request(app).post('/api/links').set(auth()).send({ originalUrl });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('originalUrl');
    expect(prisma.link.create).not.toHaveBeenCalled();
  });

  it('rejeita código personalizado já usado com 409', async () => {
    prisma.link.findUnique.mockResolvedValue(fakeLink({ code: 'promo', userId: 2 }));

    const res = await request(app)
      .post('/api/links')
      .set(auth())
      .send({ originalUrl: 'https://example.com', customCode: 'promo' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Este código já está em uso');
    expect(prisma.link.create).not.toHaveBeenCalled();
  });

  it('rejeita código reservado com 409 e formato inválido com 400', async () => {
    const reserved = await request(app)
      .post('/api/links')
      .set(auth())
      .send({ originalUrl: 'https://example.com', customCode: 'api' });
    expect(reserved.status).toBe(409);

    const invalid = await request(app)
      .post('/api/links')
      .set(auth())
      .send({ originalUrl: 'https://example.com', customCode: 'com espaço!' });
    expect(invalid.status).toBe(400);
  });

  it('cria link sem código (201) com code de 6 caracteres e shortUrl', async () => {
    prisma.link.findUnique.mockResolvedValue(null);
    prisma.link.create.mockImplementation(async ({ data }) => fakeLink({ ...data, id: 20, _count: undefined }));

    const res = await request(app).post('/api/links').set(auth()).send({ originalUrl: '  https://example.com/x  ' });

    expect(res.status).toBe(201);
    expect(res.body.link.code).toMatch(/^[a-zA-Z0-9]{6}$/);
    expect(res.body.link.shortUrl).toBe(`http://localhost:8080/${res.body.link.code}`);
    expect(res.body.link).toMatchObject({ originalUrl: 'https://example.com/x', clicksCount: 0, status: 'active' });
    expect(prisma.link.create.mock.calls[0][0].data.userId).toBe(1);
  });

  it('rejeita data de expiração no passado com 400', async () => {
    const res = await request(app)
      .post('/api/links')
      .set(auth())
      .send({ originalUrl: 'https://example.com', expiresAt: '2020-01-01T00:00:00Z' });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('expiresAt');
  });

  it('limita a 10 criações por minuto por usuário (429)', async () => {
    const spammer = { id: 999, name: 'Spam', email: 'spam@exemplo.com' };
    prisma.link.findUnique.mockResolvedValue(null);
    prisma.link.create.mockImplementation(async ({ data }) => fakeLink({ ...data, _count: undefined }));

    for (let i = 0; i < 10; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const ok = await request(app).post('/api/links').set(auth(spammer)).send({ originalUrl: 'https://example.com' });
      expect(ok.status).toBe(201);
    }
    const res = await request(app).post('/api/links').set(auth(spammer)).send({ originalUrl: 'https://example.com' });

    expect(res.status).toBe(429);
    expect(res.body.error.status).toBe(429);
  });
});

describe('GET/PATCH/DELETE /api/links/:id', () => {
  it('responde 404 para link de outro usuário (busca filtrada pelo dono)', async () => {
    prisma.link.findFirst.mockResolvedValue(null);

    const res = await request(app).get('/api/links/10').set(auth());

    expect(res.status).toBe(404);
    expect(prisma.link.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 10, userId: 1 } }));
  });

  it('responde 400 para id que não é inteiro positivo', async () => {
    const res = await request(app).get('/api/links/abc').set(auth());
    expect(res.status).toBe(400);
  });

  it('desativa o link (200 com status "inactive")', async () => {
    prisma.link.findFirst.mockResolvedValue(fakeLink());
    prisma.link.update.mockImplementation(async ({ data }) => fakeLink(data));

    const res = await request(app).patch('/api/links/10').set(auth()).send({ isActive: false });

    expect(res.status).toBe(200);
    expect(res.body.link).toMatchObject({ isActive: false, status: 'inactive' });
    expect(prisma.link.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 10 }, data: { isActive: false } }));
  });

  it('rejeita PATCH com corpo vazio (400)', async () => {
    const res = await request(app).patch('/api/links/10').set(auth()).send({});
    expect(res.status).toBe(400);
    expect(prisma.link.update).not.toHaveBeenCalled();
  });

  it('exclui o link do usuário (204)', async () => {
    prisma.link.findFirst.mockResolvedValue(fakeLink());
    prisma.link.delete.mockResolvedValue(fakeLink());

    const res = await request(app).delete('/api/links/10').set(auth());

    expect(res.status).toBe(204);
    expect(prisma.link.delete).toHaveBeenCalledWith({ where: { id: 10 } });
  });
});

describe('GET /api/links/:id/stats', () => {
  it('devolve byDay com todos os dias pedidos (inclusive zeros), total, topReferers e recent', async () => {
    const now = Date.now();
    prisma.link.findFirst.mockResolvedValue(fakeLink());
    prisma.click.count.mockResolvedValue(5);
    prisma.click.findMany
      .mockResolvedValueOnce([
        { clickedAt: new Date(now) },
        { clickedAt: new Date(now) },
        { clickedAt: new Date(now - 2 * 24 * 60 * 60 * 1000) },
      ])
      .mockResolvedValueOnce([{ clickedAt: new Date(now), userAgent: 'jest', referer: null }]);
    prisma.click.groupBy.mockResolvedValue([
      { referer: null, _count: { _all: 1 } },
      { referer: 'https://www.instagram.com/', _count: { _all: 4 } },
    ]);

    const res = await request(app).get('/api/links/10/stats?days=7').set(auth());

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(5);
    expect(res.body.days).toBe(7);
    expect(res.body.byDay).toHaveLength(7);
    const dates = res.body.byDay.map((d) => d.date);
    expect([...dates].sort()).toEqual(dates); // ordem crescente
    expect(dates[6]).toBe(toDayKey(new Date(now))); // último dia = hoje (fuso SP)
    expect(res.body.byDay[6].count).toBe(2);
    expect(res.body.byDay[4].count).toBe(1);
    expect(res.body.byDay.filter((d) => d.count === 0)).toHaveLength(5);
    expect(res.body.topReferers[0]).toEqual({ referer: 'https://www.instagram.com/', count: 4 });
    expect(res.body.recent).toHaveLength(1);
  });

  it('valida o parâmetro days (1 a 365)', async () => {
    const res = await request(app).get('/api/links/10/stats?days=400').set(auth());
    expect(res.status).toBe(400);
  });
});
