require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const connectDB = require('./config/db');
const { initializeFirebase } = require('./config/firebase');

const app = express();
const PORT = process.env.PORT || 3000;

const origensPermitidas = String(process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origem) => origem.trim())
  .filter(Boolean);

const responderLimite = (req, res) => {
  res.status(429).json({ error: 'Demasiados pedidos. Tenta novamente dentro de instantes.' });
};

const limiteGeral = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: responderLimite,
});

const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: responderLimite,
});

const limitePedidos = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: responderLimite,
});

const limiteMensagens = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: responderLimite,
});

const limiteServicos = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: responderLimite,
});

const limiteUpload = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: responderLimite,
});

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
        connectSrc: [
          "'self'",
          "https://identitytoolkit.googleapis.com",
          "https://securetoken.googleapis.com",
          "https://api.cloudinary.com",
        ],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"],
      },
    },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origensPermitidas.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
  })
);
app.use(express.json({ limit: '100kb' }));

app.use('/api', limiteGeral);
app.post('/api/auth/login', limiteLogin);
app.post('/api/orders', limitePedidos);
app.post('/api/orders/:id/mensagens', limiteMensagens);
app.post('/api/services', limiteServicos);
app.post('/api/upload/assinatura', limiteUpload);

(async () => {
  await connectDB();
  initializeFirebase();

  // Rotas da API
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/profile', require('./routes/profile'));
  app.use('/api/categories', require('./routes/categories'));
  app.use('/api/services', require('./routes/services'));
  app.use('/api/orders', require('./routes/orders'));
  app.use('/api/upload', require('./routes/upload'));
  app.use('/api/notificacoes', require('./routes/notificacoes'));
  app.use('/api/agenda', require('./routes/agenda'));
  app.use('/api/admin', require('./routes/admin'));

  // Produção: servir o frontend compilado quando frontend/dist existir.
  const distPath = path.join(__dirname, 'frontend', 'dist');
  const temDist = fs.existsSync(path.join(distPath, 'index.html'));
  if (temDist) {
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Rotas /api desconhecidas respondem sempre JSON.
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Rota não encontrada' });
  });

  // Rota raiz (sem dist, mantém a resposta JSON histórica)
  app.get('/', (req, res) => {
    res.json({ message: 'Marketplace de Serviços Locais API' });
  });

  // Erros finais em JSON, nunca HTML.
  app.use((erro, req, res, next) => {
    if (res.headersSent) return next(erro);
    console.error('Erro não tratado:', erro.message);
    const estado = erro.status || erro.statusCode || 500;
    res.status(estado).json({ error: estado < 500 ? erro.message : 'Erro interno do servidor' });
  });

  app.listen(PORT, () => {
    console.log(`Servidor a correr na porta ${PORT}`);
  });
})();
