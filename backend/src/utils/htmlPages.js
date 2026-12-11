// Páginas HTML amigáveis devolvidas pelo redirecionamento (GET /:code)
// quando o link não existe (404), está desativado (404) ou expirou (410).
const config = require('../config');

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderPage({ title, message, emoji = '🔗' }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
           font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #f4f6fb; color: #1f2937; }
    .card { background: #fff; padding: 40px 48px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,.08);
            max-width: 440px; text-align: center; }
    .emoji { font-size: 48px; }
    h1 { font-size: 22px; margin: 12px 0 8px; }
    p { color: #4b5563; line-height: 1.5; }
    a { display: inline-block; margin-top: 16px; padding: 10px 18px; border-radius: 8px; background: #4f46e5;
        color: #fff; text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <div class="emoji">${emoji}</div>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <a href="${escapeHtml(config.corsOrigin)}">Ir para o encurtador</a>
  </div>
</body>
</html>`;
}

const pages = {
  notFound: () =>
    renderPage({ title: 'Link não encontrado', message: 'Este link curto não existe. Confira se digitou o endereço corretamente.', emoji: '🔍' }),
  disabled: () =>
    renderPage({ title: 'Link indisponível', message: 'Este link foi desativado pelo dono e não está mais disponível.', emoji: '⛔' }),
  expired: () =>
    renderPage({ title: 'Link expirado', message: 'Este link passou da data de validade e não redireciona mais.', emoji: '⌛' }),
};

module.exports = { renderPage, pages, escapeHtml };
