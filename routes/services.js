const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { requireAuth, optionalAuth } = require('../config/firebase');
const { requireAdminOrOwner, requireEmailVerified } = require('../middleware/roles');
const { numeroEstrito, textoLimitado, validarImagens, normalizarRegrasTempo } = require('../utils/validacao');
const { ESTADOS_BLOQUEIO } = require('../utils/agenda');
const Service = require('../models/service');
const Category = require('../models/category');
const ProviderProfile = require('../models/providerProfile');
const Review = require('../models/review');
const User = require('../models/user');
const Order = require('../models/order');
const { calcularDuracao } = require('../utils/duracao');

const MAX_LIMIT = 48;

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function numero(valor, fallback = 0) {
  const parsed = Number(valor);
  return Number.isFinite(parsed) ? parsed : fallback;
}

// Junta a categoria e o prestador a cada serviço, para o frontend não ter
// de fazer pedidos extra por cada cartão.
async function comPrestador(servicos) {
  const uids = [...new Set(servicos.map((s) => s.prestadorId).filter(Boolean))];

  const [perfis, utilizadores] = await Promise.all([
    ProviderProfile.find({ userId: { $in: uids } }).lean(),
    User.find({ uid: { $in: uids } }).select('uid name isDemo').lean(),
  ]);

  const perfilPorUid = new Map(perfis.map((p) => [p.userId, p]));
  const nomePorUid = new Map(utilizadores.map((u) => [u.uid, u.name]));

  return servicos.map((servico) => {
    const categoria = servico.categoriaId && typeof servico.categoriaId === 'object'
      ? servico.categoriaId
      : null;
    const perfil = perfilPorUid.get(servico.prestadorId);

    return {
      ...servico,
      categoriaId: categoria?._id || servico.categoriaId || null,
      categoria,
      prestador: {
        uid: servico.prestadorId,
        nome: nomePorUid.get(servico.prestadorId) || 'Prestador',
        zona: perfil?.zona || servico.zona || '',
        bio: perfil?.bio || '',
        mediaAvaliacoes: perfil?.mediaAvaliacoes || 0,
        totalAvaliacoes: perfil?.totalAvaliacoes || 0,
      },
    };
  });
}

async function resolverCategoria(valor) {
  if (!valor) return null;

  if (mongoose.isValidObjectId(valor)) {
    return Category.findById(valor);
  }

  return Category.findOne({ slug: String(valor).toLowerCase() });
}

async function eAdminReq(req) {
  if (!req.user?.uid) return false;
  const utilizador = await User.findOne({ uid: req.user.uid }).select('role').lean();
  return utilizador?.role === 'admin';
}

// GET /api/services
// - Com ?page= devolve { items, page, pages, total, limit } (catálogo).
// - Sem ?page= devolve um array (compatível com "os meus serviços").
// Filtros: q, categoria (slug ou id), zona, precoMax, userId, ativo, sort
router.get('/', optionalAuth, async (req, res) => {
  try {
    const paginado = req.query.page !== undefined || req.query.limit !== undefined;
    const filter = {};

    if (req.query.userId) {
      filter.prestadorId = req.query.userId;
      const podeVerInativos = req.user?.uid === req.query.userId || (await eAdminReq(req));
      if (podeVerInativos) {
        if (req.query.ativo === 'true') filter.ativo = true;
        if (req.query.ativo === 'false') filter.ativo = false;
      } else {
        filter.ativo = true;
      }
    } else {
      filter.ativo = true;
      filter.categoriaId = { $ne: null };

      if (req.query.prestadorId) filter.prestadorId = req.query.prestadorId;
    }

    if (req.query.categoria) {
      const categoria = await resolverCategoria(req.query.categoria);
      if (!categoria) return res.json(paginado ? { items: [], page: 1, pages: 0, total: 0, limit: 0 } : []);
      filter.categoriaId = categoria._id;
    }

    if (req.query.zona) {
      filter.zona = new RegExp(`^${escapeRegex(req.query.zona)}$`, 'i');
    }

    if (req.query.q) {
      const termo = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ titulo: termo }, { descricao: termo }];
    }

    if (req.query.precoMax !== undefined && req.query.precoMax !== '') {
      try {
        filter.preco = { $lte: numeroEstrito(req.query.precoMax, 'Preço máximo', { min: 0 }) };
      } catch (erro) {
        return res.status(400).json({ error: erro.message });
      }
    }

    // Classificação mínima do prestador (avaliações verificadas).
    if (req.query.avaliacaoMin !== undefined && req.query.avaliacaoMin !== '') {
      const min = numero(req.query.avaliacaoMin, 0);
      const perfis = await ProviderProfile.find({ mediaAvaliacoes: { $gte: min }, totalAvaliacoes: { $gt: 0 } })
        .select('userId')
        .lean();
      const ids = perfis.map((p) => p.userId);

      if (filter.prestadorId) {
        const anterior = filter.prestadorId;
        delete filter.prestadorId;
        filter.$and = [
          typeof anterior === 'string' ? { prestadorId: anterior } : anterior,
          { prestadorId: { $in: ids } },
        ];
      } else {
        filter.prestadorId = { $in: ids };
      }
    }

    const ordenacao = req.query.sort === 'preco_asc'
      ? { preco: 1 }
      : req.query.sort === 'preco_desc'
        ? { preco: -1 }
        : { createdAt: -1 };

    if (!paginado) {
      const servicos = await Service.find(filter)
        .sort(ordenacao)
        .limit(200)
        .populate('categoriaId', 'nome slug icone')
        .lean();

      return res.json(await comPrestador(servicos));
    }

    const page = Math.max(1, Math.trunc(numero(req.query.page, 1)));
    const limit = Math.min(MAX_LIMIT, Math.max(1, Math.trunc(numero(req.query.limit, 12))));

    const [total, servicos] = await Promise.all([
      Service.countDocuments(filter),
      Service.find(filter)
        .sort(ordenacao)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('categoriaId', 'nome slug icone')
        .lean(),
    ]);

    res.json({
      items: await comPrestador(servicos),
      page,
      pages: Math.ceil(total / limit),
      total,
      limit,
    });
  } catch (error) {
    console.error('Erro ao listar serviços:', error.message);
    res.status(500).json({ error: 'Erro ao buscar serviços' });
  }
});

// GET /api/services/:id - Detalhe do serviço com categoria e prestador.
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Serviço não encontrado' });
    }

    const servico = await Service.findById(req.params.id)
      .populate('categoriaId', 'nome slug icone descricao')
      .lean();

    if (!servico) return res.status(404).json({ error: 'Serviço não encontrado' });

    if (servico.ativo === false) {
      const podeVer = req.user?.uid === servico.prestadorId || (await eAdminReq(req));
      if (!podeVer) return res.status(404).json({ error: 'Serviço não encontrado' });
    }

    const [detalhe] = await comPrestador([servico]);
    res.json(detalhe);
  } catch (error) {
    console.error('Erro ao buscar serviço:', error.message);
    res.status(500).json({ error: 'Erro ao buscar serviço' });
  }
});

// POST /api/services/:id/duracao - Pré-visualização da duração para o cliente.
// O cálculo final é sempre refeito no backend ao criar o pedido.
router.post('/:id/duracao', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Serviço não encontrado' });
    }
    const servico = await Service.findById(req.params.id).select('regras_tempo').lean();
    if (!servico) return res.status(404).json({ error: 'Serviço não encontrado' });

    const regras = servico.regras_tempo || { tipo: 'fixo', tempo_base: 60 };
    res.json(calcularDuracao(regras, req.body || {}));
  } catch (erro) {
    res.status(400).json({ error: erro.message });
  }
});

// GET /api/services/:id/avaliacoes - Avaliações verificadas do serviço.
router.get('/:id/avaliacoes', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Serviço não encontrado' });
    }

    const servico = await Service.findById(req.params.id).select('_id').lean();
    if (!servico) return res.status(404).json({ error: 'Serviço não encontrado' });

    const avaliacoes = await Review.find({ servicoId: servico._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const clienteIds = [...new Set(avaliacoes.map((a) => a.clienteId))];
    const clientes = await User.find({ uid: { $in: clienteIds } }).select('uid name').lean();
    const nomePorUid = new Map(clientes.map((u) => [u.uid, u.name]));

    res.json(
      avaliacoes.map((avaliacao) => ({
        _id: avaliacao._id,
        classificacao: avaliacao.classificacao,
        comentario: avaliacao.comentario,
        createdAt: avaliacao.createdAt,
        cliente: {
          uid: avaliacao.clienteId,
          nome: nomePorUid.get(avaliacao.clienteId) || 'Cliente',
        },
      }))
    );
  } catch (error) {
    console.error('Erro ao listar avaliações:', error.message);
    res.status(500).json({ error: 'Erro ao buscar avaliações' });
  }
});

// POST /api/services - Publicar serviço.
// Publicar um serviço ativa automaticamente o perfil de prestador da conta.
router.post('/', requireAuth, requireEmailVerified, async (req, res) => {
  try {
    const body = req.body || {};
    let titulo;
    let descricao;
    let zona;
    let preco;
    let imagens;
    let regrasTempo;
    try {
      titulo = textoLimitado(body.titulo ?? body.title, 'Título', { max: 120, obrigatorio: true });
      descricao = textoLimitado(body.descricao ?? body.description, 'Descrição', { max: 3000 });
      zona = textoLimitado(body.zona ?? body.location, 'Localização', { max: 80, obrigatorio: true });
      preco = numeroEstrito(body.preco ?? body.price, 'Preço', { min: 0, max: 100000 });
      imagens = validarImagens(body.imagens);
      regrasTempo = normalizarRegrasTempo(body.regras_tempo) || { tipo: 'fixo', tempo_base: 60 };
    } catch (erro) {
      return res.status(erro.statusCode || 400).json({ error: erro.message });
    }

    const categoriaValor = body.categoriaId ?? body.categoria;
    if (!categoriaValor) {
      return res.status(400).json({ error: 'Categoria obrigatória' });
    }
    const categoria = await resolverCategoria(categoriaValor);
    if (!categoria) return res.status(400).json({ error: 'Categoria inválida' });
    if (!categoria.ativa) {
      return res.status(400).json({ error: 'Essa categoria está desativada' });
    }

    await ProviderProfile.findOneAndUpdate(
      { userId: req.user.uid },
      { $setOnInsert: { bio: '', zona } },
      { upsert: true, setDefaultsOnInsert: true }
    );

    const servico = await Service.create({
      prestadorId: req.user.uid,
      categoriaId: categoria?._id || null,
      titulo,
      descricao,
      preco,
      zona,
      ativo: body.ativo !== false,
      imagens,
      regras_tempo: regrasTempo,
    });

    res.status(201).json(servico);
  } catch (error) {
    console.error('Erro ao criar serviço:', error.message);
    res.status(500).json({ error: 'Erro ao criar serviço' });
  }
});

// PUT /api/services/:id - Editar serviço (dono ou admin).
router.put(
  '/:id',
  requireAuth,
  requireEmailVerified,
  requireAdminOrOwner(async (req) => {
    if (!mongoose.isValidObjectId(req.params.id)) return null;
    const servico = await Service.findById(req.params.id).select('prestadorId');
    return servico?.prestadorId || null;
  }),
  async (req, res) => {
    try {
      const body = req.body || {};
      const atualizacoes = {};

      if (body.titulo !== undefined || body.title !== undefined) {
        atualizacoes.titulo = textoLimitado(body.titulo ?? body.title, 'Título', { max: 120, obrigatorio: true });
      }

      if (body.descricao !== undefined || body.description !== undefined) {
        atualizacoes.descricao = textoLimitado(body.descricao ?? body.description, 'Descrição', { max: 3000 });
      }

      if (body.zona !== undefined || body.location !== undefined) {
        atualizacoes.zona = textoLimitado(body.zona ?? body.location, 'Localização', { max: 80, obrigatorio: true });
      }

      if (body.preco !== undefined || body.price !== undefined) {
        atualizacoes.preco = numeroEstrito(body.preco ?? body.price, 'Preço', { min: 0, max: 100000 });
      }

      if (body.categoriaId !== undefined || body.categoria !== undefined) {
        const categoria = await resolverCategoria(body.categoriaId ?? body.categoria);
        if (!categoria) return res.status(400).json({ error: 'Categoria inválida' });
        if (!categoria.ativa) return res.status(400).json({ error: 'Essa categoria está desativada' });
        atualizacoes.categoriaId = categoria._id;
      }

      if (body.ativo !== undefined) atualizacoes.ativo = Boolean(body.ativo);

      if (body.imagens !== undefined) atualizacoes.imagens = validarImagens(body.imagens);
      if (body.regras_tempo !== undefined) {
        const normalizadas = normalizarRegrasTempo(body.regras_tempo);
        if (normalizadas) atualizacoes.regras_tempo = normalizadas;
      }

      const servico = await Service.findByIdAndUpdate(req.params.id, atualizacoes, {
        new: true,
        runValidators: true,
      });

      if (!servico) return res.status(404).json({ error: 'Serviço não encontrado' });
      res.json(servico);
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      console.error('Erro ao editar serviço:', error.message);
      res.status(500).json({ error: 'Erro ao editar serviço' });
    }
  }
);

// DELETE /api/services/:id - Apagar serviço (dono ou admin).
router.delete(
  '/:id',
  requireAuth,
  requireAdminOrOwner(async (req) => {
    if (!mongoose.isValidObjectId(req.params.id)) return null;
    const servico = await Service.findById(req.params.id).select('prestadorId');
    return servico?.prestadorId || null;
  }),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(404).json({ error: 'Serviço não encontrado' });
      }

      const pedidosAtivos = await Order.countDocuments({
        servicoId: req.params.id,
        estado: { $in: ESTADOS_BLOQUEIO },
      });
      if (pedidosAtivos > 0) {
        return res.status(409).json({
          error: 'Este serviço tem pedidos ativos. Desativa-o em vez de o apagar.',
        });
      }

      const deleted = await Service.findByIdAndDelete(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Serviço não encontrado' });
      res.json({ message: 'Serviço apagado', id: deleted._id });
    } catch (error) {
      console.error('Erro ao apagar serviço:', error.message);
      res.status(500).json({ error: 'Erro ao apagar serviço' });
    }
  }
);

module.exports = router;
