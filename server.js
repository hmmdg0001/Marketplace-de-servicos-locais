require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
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

app.use(helmet());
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

  // Rota raiz
  app.get('/', (req, res) => {
    res.json({ message: 'Marketplace de Serviços Locais API' });
  });

  app.listen(PORT, () => {
    console.log(`Servidor a correr na porta ${PORT}`);
  });
})();
