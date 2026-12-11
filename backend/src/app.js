// Monta a aplicação Express (sem chamar listen, para poder ser usada nos testes).
const express = require('express');
const cors = require('cors');
const config = require('./config');
const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const linksRoutes = require('./routes/links.routes');
const redirectRoutes = require('./routes/redirect.routes');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');

const app = express();

// Necessário para ler o IP/proxy corretamente atrás do nginx
app.set('trust proxy', true);

app.use(cors({ origin: config.corsOrigin.split(',').map((o) => o.trim()) }));
app.use(express.json({ limit: '100kb' }));

// ---------- API (JSON) ----------
const api = express.Router();
api.use('/health', healthRoutes);
api.use('/auth', authRoutes);
api.use('/links', linksRoutes);
api.use(notFoundHandler); // qualquer /api/* desconhecido -> 404 JSON
app.use('/api', api);

// ---------- Raiz e redirecionamento dos links curtos ----------
app.get('/', (req, res) => res.redirect(config.corsOrigin.split(',')[0].trim()));
app.use(redirectRoutes);

app.use(errorHandler);

module.exports = app;
