// Testes da autenticação e da infraestrutura da API.
// O Prisma é substituído por um mock: os testes não precisam de banco rodando.
jest.mock('../src/lib/prisma', () => ({
  user: { findUnique: jest.fn(), create: jest.fn() },
  $queryRaw: jest.fn(),
}));

const request = require('supertest');
const bcrypt = require('bcryptjs');
const prisma = require('../src/lib/prisma');
const app = require('../src/app');
const { signToken } = require('../src/middlewares/auth');

const fakeUser = {
  id: 1,
  name: 'Usuário Teste',
  email: 'teste@exemplo.com',
  passwordHash: bcrypt.hashSync('senha123', 4),
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('GET /api/health', () => {
  it('responde 200 quando o banco está acessível', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('responde 503 quando o banco está fora do ar', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
  });
});

describe('POST /api/auth/register', () => {
  it('cria o usuário e devolve token (201) sem expor a senha', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({ ...fakeUser, ...data }));

    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Usuário Teste', email: 'TESTE@exemplo.com', password: 'senha123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('teste@exemplo.com'); // e-mail normalizado
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejeita dados inválidos com 400 e lista os campos', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nao-e-email', password: '123' });

    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejeita e-mail já cadastrado com 409', async () => {
    prisma.user.findUnique.mockResolvedValue(fakeUser);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Outro', email: 'teste@exemplo.com', password: 'senha123' });

    expect(res.status).toBe(409);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejeita JSON malformado com 400', async () => {
    const res = await request(app).post('/api/auth/register').set('Content-Type', 'application/json').send('{"name":');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('faz login com credenciais corretas (200)', async () => {
    prisma.user.findUnique.mockResolvedValue(fakeUser);
    const res = await request(app).post('/api/auth/login').send({ email: 'teste@exemplo.com', password: 'senha123' });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('recusa senha errada com 401', async () => {
    prisma.user.findUnique.mockResolvedValue(fakeUser);
    const res = await request(app).post('/api/auth/login').send({ email: 'teste@exemplo.com', password: 'errada' });
    expect(res.status).toBe(401);
  });

  it('recusa e-mail inexistente com 401 (mesma mensagem, sem revelar se o e-mail existe)', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    const res = await request(app).post('/api/auth/login').send({ email: 'ninguem@exemplo.com', password: 'qualquer' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('exige token (401 sem Authorization)', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('recusa token inválido com 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer token-falso');
    expect(res.status).toBe(401);
  });

  it('devolve o usuário logado com token válido (200)', async () => {
    prisma.user.findUnique.mockResolvedValue(fakeUser);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${signToken(fakeUser)}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: 1, email: 'teste@exemplo.com' });
  });
});

describe('Rotas desconhecidas', () => {
  it('responde 404 JSON para /api/rota-inexistente', async () => {
    const res = await request(app).get('/api/rota-inexistente');
    expect(res.status).toBe(404);
    expect(res.body.error.status).toBe(404);
  });
});
