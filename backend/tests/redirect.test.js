// Testes do redirecionamento público GET /:code (Prisma mockado, sem banco).
jest.mock('../src/lib/prisma', () => ({
  link: { findUnique: jest.fn() },
  click: { create: jest.fn() },
}));

const request = require('supertest');
const prisma = require('../src/lib/prisma');
const app = require('../src/app');

const DAY = 24 * 60 * 60 * 1000;

function fakeLink(overrides = {}) {
  return {
    id: 1,
    code: 'natal2026',
    originalUrl: 'https://www.example.com/campanhas/natal-2026',
    isActive: true,
    expiresAt: null,
    userId: 1,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('GET /:code', () => {
  it('redireciona link ativo com 302, Location correto e registra o clique', async () => {
    prisma.link.findUnique.mockResolvedValue(fakeLink());
    prisma.click.create.mockResolvedValue({ id: 1 });

    const res = await request(app)
      .get('/natal2026')
      .set('User-Agent', 'JestBrowser/1.0')
      .set('Referer', 'https://www.instagram.com/');

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('https://www.example.com/campanhas/natal-2026');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(prisma.click.create).toHaveBeenCalledWith({
      data: { linkId: 1, userAgent: 'JestBrowser/1.0', referer: 'https://www.instagram.com/' },
    });
  });

  it('responde 410 com página amigável para link expirado (sem registrar clique)', async () => {
    prisma.link.findUnique.mockResolvedValue(fakeLink({ expiresAt: new Date(Date.now() - DAY) }));

    const res = await request(app).get('/natal2026');

    expect(res.status).toBe(410);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toContain('Link expirado');
    expect(prisma.click.create).not.toHaveBeenCalled();
  });

  it('responde 404 com página amigável para código inexistente', async () => {
    prisma.link.findUnique.mockResolvedValue(null);

    const res = await request(app).get('/naoexiste');

    expect(res.status).toBe(404);
    expect(res.text).toContain('Link não encontrado');
  });

  it('responde 404 com página de link desativado', async () => {
    prisma.link.findUnique.mockResolvedValue(fakeLink({ isActive: false }));

    const res = await request(app).get('/antigo');

    expect(res.status).toBe(404);
    expect(res.text).toContain('Link indisponível');
    expect(prisma.click.create).not.toHaveBeenCalled();
  });

  it('redireciona mesmo se falhar ao gravar o clique', async () => {
    prisma.link.findUnique.mockResolvedValue(fakeLink());
    prisma.click.create.mockRejectedValue(new Error('banco fora do ar'));
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app).get('/natal2026');

    expect(res.status).toBe(302);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('trunca user-agent longo em 512 caracteres', async () => {
    prisma.link.findUnique.mockResolvedValue(fakeLink());
    prisma.click.create.mockResolvedValue({ id: 2 });

    await request(app).get('/natal2026').set('User-Agent', 'x'.repeat(1000));

    expect(prisma.click.create.mock.calls[0][0].data.userAgent).toHaveLength(512);
  });
});
