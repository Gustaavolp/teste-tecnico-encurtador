// Cliente HTTP da API. Todas as telas devem usar estas funções.
// - Adiciona automaticamente o token JWT salvo no login.
// - Em erro, lança ApiError com a mensagem e os detalhes devolvidos pela API,
//   prontos para mostrar ao usuário.

const TOKEN_KEY = 'encurtador.token';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details; // ex.: [{ field: 'email', message: 'E-mail inválido' }]
  }
}

// Chamado quando a API responde 401 (token expirado/inválido). Definido pelo AuthContext.
let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStorage.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError(0, 'Não foi possível conectar ao servidor. Tente novamente.');
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && auth && token) onUnauthorized();
    const message = data?.error?.message || `Erro ${response.status}`;
    throw new ApiError(response.status, message, data?.error?.details);
  }

  return data;
}

// ---------- Autenticação ----------
export const authApi = {
  register: (name, email, password) =>
    apiRequest('/auth/register', { method: 'POST', body: { name, email, password }, auth: false }),
  login: (email, password) => apiRequest('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  me: () => apiRequest('/auth/me'),
};

// ---------- Links (contrato em docs/API.md) ----------
export const linksApi = {
  list: () => apiRequest('/links'),
  get: (id) => apiRequest(`/links/${id}`),
  create: (payload) => apiRequest('/links', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/links/${id}`, { method: 'PATCH', body: payload }),
  remove: (id) => apiRequest(`/links/${id}`, { method: 'DELETE' }),
  stats: (id, days = 30) => apiRequest(`/links/${id}/stats?days=${days}`),
};
