const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { requireAuth } = require('../config/firebase');
const { requireEmailVerified } = require('../middleware/roles');
const Order = require('../models/order');
const Service = require('../models/service');
const ProviderProfile = require('../models/providerProfile');
const Review = require('../models/review');
const User = require('../models/user');
const Message = require('../models/message');
const Notification = require('../models/notification');
const Slot = require('../models/slot');
const { calcularDuracao } = require('../utils/duracao');
const { validarInicio, diaEmLisboa, blocosDe15, ESTADOS_BLOQUEIO } = require('../utils/agenda');
const { ErroValidacao } = require('../utils/validacao');

// Máquina de estados do pedido. "por" indica quem pode executar a ação.
const TRANSICOES = {
  aceitar: { de: ['Submetido'], para: 'Aceite', por: 'prestador' },
  recusar: { de: ['Submetido'], para: 'Recusado', por: 'prestador' },
  iniciar: { de: ['Aceite'], para: 'Em execução', por: 'prestador' },
  concluir: { de: ['Em execução'], para: 'Aguarda confirmação', por: 'prestador' },
  confirmar: { de: ['Aguarda confirmação'], para: 'Concluído', por: 'cliente' },
  cancelar: { de: ['Submetido', 'Aceite'], para: 'Cancelado', por: 'ambos' },
};

const POPULATE_SERVICO = {
  path: 'servicoId',
  select: 'titulo zona preco categoriaId',
  populate: { path: 'categoriaId', select: 'nome slug icone' },
};

// Junta nomes e dados públicos do serviço/prestador a cada pedido.
async function hidratar(pedidos) {
  const uids = [...new Set(pedidos.flatMap((p) => [p.clienteId, p.prestadorId]).filter(Boolean))];

  const pedidoIds = pedidos.map((p) => p._id);

  const [utilizadores, perfis, avaliacoes] = await Promise.all([
    User.find({ uid: { $in: uids } }).select('uid name').lean(),
    ProviderProfile.find({ userId: { $in: uids } }).lean(),
    Review.find({ pedidoId: { $in: pedidoIds } }).lean(),
  ]);

  const nomePorUid = new Map(utilizadores.map((u) => [u.uid, u.name]));
  const perfilPorUid = new Map(perfis.map((p) => [p.userId, p]));
  const avaliacaoPorPedido = new Map(avaliacoes.map((a) => [String(a.pedidoId), a]));

  return pedidos.map((pedido) => {
    const servico = pedido.servicoId && typeof pedido.servicoId === 'object' ? pedido.servicoId : null;
    const categoria = servico?.categoriaId && typeof servico.categoriaId === 'object' ? servico.categoriaId : null;
    const perfil = perfilPorUid.get(pedido.prestadorId);

    return {
      ...pedido,
      servicoId: servico?._id || pedido.servicoId,
      servico: servico
        ? {
            _id: servico._id,
            titulo: servico.titulo,
            zona: servico.zona,
            preco: servico.preco,
            categoria,
          }
        : pedido.servicoTitulo
          ? {
              _id: pedido.servicoId,
              titulo: pedido.servicoTitulo,
              zona: '',
              preco: pedido.preco,
              categoria: null,
            }
          : null,
      cliente: {
        uid: pedido.clienteId,
        nome: nomePorUid.get(pedido.clienteId) || 'Cliente',
      },
      prestador: {
        uid: pedido.prestadorId,
        nome: nomePorUid.get(pedido.prestadorId) || 'Prestador',
        mediaAvaliacoes: perfil?.mediaAvaliacoes || 0,
        totalAvaliacoes: perfil?.totalAvaliacoes || 0,
      },
      avaliacao: avaliacaoPorPedido.get(String(pedido._id)) || null,
    };
  });
}

async function pedidoHidratado(id) {
  const pedido = await Order.findById(id).populate(POPULATE_SERVICO).lean();
  if (!pedido) return null;
  const [hidratado] = await hidratar([pedido]);
  return hidratado;
}

async function eAdmin(uid) {
  const utilizador = await User.findOne({ uid }).select('role').lean();
  return utilizador?.role === 'admin';
}

// Participantes que devem receber um aviso sobre uma ação do remetente.
// Um participante só avisa a outra parte; um admin (suporte) avisa os dois participantes.
function destinatariosAviso(pedido, remetenteUid) {
  if (remetenteUid === pedido.clienteId) return [pedido.prestadorId].filter(Boolean);
  if (remetenteUid === pedido.prestadorId) return [pedido.clienteId].filter(Boolean);
  return [pedido.clienteId, pedido.prestadorId].filter(Boolean);
}

async function registarNotificacoes(itens, contexto) {
  if (!itens.length) return;
  try {
    await Notification.insertMany(itens);
  } catch (erro) {
    console.error(`Erro ao criar notificações (${contexto}):`, erro.message);
  }
}

// GET /api/orders - Pedidos em que o utilizador é cliente ou prestador.
// ?papel=cliente|prestador filtra a lista.
router.get('/', requireAuth, async (req, res) => {
  try {
    let filtro = { $or: [{ clienteId: req.user.uid }, { prestadorId: req.user.uid }] };

    if (req.query.papel === 'cliente') filtro = { clienteId: req.user.uid };
    if (req.query.papel === 'prestador') filtro = { prestadorId: req.user.uid };

    const pedidos = await Order.find(filtro)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate(POPULATE_SERVICO)
      .lean();

    res.json(await hidratar(pedidos));
  } catch (error) {
    console.error('Erro ao listar pedidos:', error.message);
    res.status(500).json({ error: 'Erro ao buscar pedidos' });
  }
});

// GET /api/orders/:id - Detalhe com histórico. Só participantes ou admin.
router.get('/:id', requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    const pedido = await pedidoHidratado(req.params.id);
    if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado' });

    const participa = pedido.clienteId === req.user.uid || pedido.prestadorId === req.user.uid;
    const admin = !participa && (await eAdmin(req.user.uid));

    if (!participa && !admin) {
      return res.status(403).json({ error: 'Não tens acesso a este pedido' });
    }

    pedido.papel = admin ? 'admin' : pedido.prestadorId === req.user.uid ? 'prestador' : 'cliente';
    res.json(pedido);
  } catch (error) {
    console.error('Erro ao buscar pedido:', error.message);
    res.status(500).json({ error: 'Erro ao buscar pedido' });
  }
});

// POST /api/orders - Criar pedido para um serviço publicado.
router.post('/', requireAuth, requireEmailVerified, async (req, res) => {
  try {
    const body = req.body || {};
    const servicoId = body.servicoId;
    const descricao = String(body.descricao || '').trim();
    const morada = String(body.morada || '').trim();

    if (!mongoose.isValidObjectId(servicoId)) {
      return res.status(400).json({ error: 'Serviço inválido' });
    }
    if (!descricao) return res.status(400).json({ error: 'Descreve o trabalho que precisas' });
    if (!morada) return res.status(400).json({ error: 'Indica a morada do serviço' });

    const servico = await Service.findById(servicoId).lean();
    if (!servico) return res.status(404).json({ error: 'Serviço não encontrado' });
    if (!servico.ativo) return res.status(400).json({ error: 'Este serviço está desativado' });
    if (servico.prestadorId === req.user.uid) {
      return res.status(400).json({ error: 'Não podes pedir o teu próprio serviço' });
    }

    // A duração é sempre calculada no backend, a partir das regras do serviço.
    const parametrosTempo = req.body.parametrosTempo || {};
    let duracao;
    let inicio;
    let fim;
    try {
      duracao = calcularDuracao(
        servico.regras_tempo || { tipo: 'fixo', tempo_base: 60 },
        parametrosTempo
      );
      inicio = validarInicio(req.body.inicio, duracao.tempoTotal);

      const dataDesejadaValor = body.dataDesejada;
      const dataDesejadaDia =
        typeof dataDesejadaValor === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dataDesejadaValor)
          ? dataDesejadaValor.slice(0, 10)
          : diaEmLisboa(new Date(dataDesejadaValor));

      if (!dataDesejadaDia) {
        throw new ErroValidacao('Indica uma data válida');
      }
      if (dataDesejadaDia !== diaEmLisboa(inicio)) {
        throw new ErroValidacao('A data desejada não corresponde ao horário escolhido');
      }

      fim = new Date(inicio.getTime() + duracao.tempoTotal * 60 * 1000);
    } catch (erro) {
      return res.status(erro.statusCode || 400).json({ error: erro.message });
    }

    // O mesmo prestador não pode ter dois serviços a sobrepor-se...
    const conflitoPrestador = await Order.findOne({
      prestadorId: servico.prestadorId,
      estado: { $in: ESTADOS_BLOQUEIO },
      inicio: { $lt: fim },
      fim: { $gt: inicio },
    });
    if (conflitoPrestador) {
      return res.status(409).json({ error: 'O prestador já tem outro pedido nesse horário' });
    }

    // ...nem o mesmo cliente pode estar em dois lugares ao mesmo tempo.
    const conflitoCliente = await Order.findOne({
      clienteId: req.user.uid,
      estado: { $in: ESTADOS_BLOQUEIO },
      inicio: { $lt: fim },
      fim: { $gt: inicio },
    });
    if (conflitoCliente) {
      return res.status(409).json({ error: 'Já tens outro pedido marcado nesse horário' });
    }

    const autor = await User.findOne({ uid: req.user.uid }).select('name').lean();

    const pedido = await Order.create({
      servicoId: servico._id,
      servicoTitulo: servico.titulo,
      clienteId: req.user.uid,
      prestadorId: servico.prestadorId,
      descricao,
      morada,
      dataDesejada: inicio,
      preco: servico.preco || 0,
      estado: 'Submetido',
      inicio,
      fim,
      tempo_total_calculado: duracao.tempoTotal,
      parametros_tempo: parametrosTempo,
      historico: [
        {
          de: null,
          para: 'Submetido',
          autorId: req.user.uid,
          autorNome: autor?.name || 'Cliente',
          data: new Date(),
        },
      ],
    });

    // Um documento por bloco de 15 min; o índice único impede dupla reserva.
    try {
      await Slot.insertMany(
        blocosDe15(inicio, fim).map((bloco) => ({
          prestadorId: servico.prestadorId,
          inicio: bloco.inicio,
          fim: bloco.fim,
          pedidoId: pedido._id,
        }))
      );
    } catch (erro) {
      await Slot.deleteMany({ pedidoId: pedido._id });
      await Order.deleteOne({ _id: pedido._id });
      return res.status(409).json({ error: 'Esse horário já foi reservado. Escolhe outro.' });
    }

    await registarNotificacoes(
      destinatariosAviso(pedido, req.user.uid).map((uid) => ({
        userId: uid,
        tipo: 'pedido',
        titulo: 'Novo pedido de serviço',
        texto: `${autor?.name || 'Um cliente'} pediu “${servico.titulo}”.`,
        pedidoId: pedido._id,
      })),
      'novo pedido'
    );

    res.status(201).json(await pedidoHidratado(pedido._id));
  } catch (error) {
    console.error('Erro ao criar pedido:', error.message);
    res.status(500).json({ error: 'Erro ao criar pedido' });
  }
});

// POST /api/orders/:id/transicoes - Aplicar uma ação da máquina de estados.
router.post('/:id/transicoes', requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    const pedido = await Order.findById(req.params.id);
    if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado' });

    const isCliente = pedido.clienteId === req.user.uid;
    const isPrestador = pedido.prestadorId === req.user.uid;

    if (!isCliente && !isPrestador) {
      return res.status(403).json({ error: 'Não tens acesso a este pedido' });
    }

    const acao = String(req.body.acao || '').trim();
    const transicao = TRANSICOES[acao];

    if (!transicao) {
      return res.status(400).json({ error: 'Ação inválida' });
    }

    const papel = isPrestador ? 'prestador' : 'cliente';

    if (transicao.por !== 'ambos' && transicao.por !== papel) {
      return res.status(403).json({
        error: transicao.por === 'prestador'
          ? 'Só o prestador pode fazer esta ação'
          : 'Só o cliente pode fazer esta ação',
      });
    }

    if (!transicao.de.includes(pedido.estado)) {
      return res.status(400).json({
        error: `Não é possível ${acao} um pedido no estado "${pedido.estado}"`,
      });
    }

    const nota = String(req.body.nota || '').trim();

    if (acao === 'cancelar' && papel === 'prestador' && !nota) {
      return res.status(400).json({ error: 'Indica o motivo do cancelamento' });
    }

    const autor = await User.findOne({ uid: req.user.uid }).select('name').lean();

    const entrada = {
      de: pedido.estado,
      para: transicao.para,
      autorId: req.user.uid,
      autorNome: autor?.name || (papel === 'prestador' ? 'Prestador' : 'Cliente'),
      nota,
      data: new Date(),
    };

    // O estado na condição evita que dois cliques ao mesmo tempo apliquem
    // a mesma transição duas vezes.
    const atualizado = await Order.findOneAndUpdate(
      { _id: pedido._id, estado: pedido.estado },
      { $set: { estado: transicao.para }, $push: { historico: entrada } },
      { new: true }
    );

    if (!atualizado) {
      return res.status(409).json({ error: 'O pedido mudou de estado entretanto. Atualiza a página.' });
    }

    // Estes estados libertam a agenda.
    if (['Cancelado', 'Recusado', 'Concluído'].includes(transicao.para)) {
      await Slot.deleteMany({ pedidoId: atualizado._id });
    }

    const hidratado = await pedidoHidratado(atualizado._id);
    const tituloServico = hidratado?.servico?.titulo || atualizado.servicoTitulo || 'o pedido';
    const textosTransicao = {
      aceitar: ['Pedido aceite', `O prestador aceitou o pedido “${tituloServico}”.`],
      recusar: ['Pedido recusado', `O prestador recusou o pedido “${tituloServico}”.`],
      iniciar: ['Execução iniciada', `O prestador iniciou a execução de “${tituloServico}”.`],
      concluir: ['Conclusão comunicada', `O prestador comunicou a conclusão de “${tituloServico}”.`],
      confirmar: ['Pedido concluído', `O cliente confirmou a conclusão de “${tituloServico}”.`],
      cancelar:
        papel === 'prestador'
          ? ['Pedido cancelado', `O prestador cancelou o pedido “${tituloServico}”.`]
          : ['Pedido cancelado', `O cliente cancelou o pedido “${tituloServico}”.`],
    };
    const [tituloNotificacao, textoNotificacao] = textosTransicao[acao] || [
      'Pedido atualizado',
      `O pedido “${tituloServico}” mudou para ${transicao.para}.`,
    ];
    const destinatarioTransicao = papel === 'prestador' ? atualizado.clienteId : atualizado.prestadorId;

    await registarNotificacoes(
      destinatarioTransicao
        ? [
            {
              userId: destinatarioTransicao,
              tipo: 'estado',
              titulo: tituloNotificacao,
              texto: textoNotificacao,
              pedidoId: atualizado._id,
            },
          ]
        : [],
      `transição ${acao}`
    );

    res.json(hidratado);
  } catch (error) {
    console.error('Erro ao atualizar pedido:', error.message);
    res.status(500).json({ error: 'Erro ao atualizar pedido' });
  }
});

// POST /api/orders/:id/avaliacao - Avaliação verificada.
// Só o cliente do pedido, só depois de Concluído e no máximo uma vez.
router.post('/:id/avaliacao', requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    const pedido = await Order.findById(req.params.id);
    if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado' });

    if (pedido.clienteId !== req.user.uid) {
      return res.status(403).json({ error: 'Só o cliente do pedido pode avaliar' });
    }

    if (pedido.estado !== 'Concluído') {
      return res.status(400).json({ error: 'Só podes avaliar pedidos concluídos' });
    }

    const classificacao = Number(req.body.classificacao);

    if (!Number.isInteger(classificacao) || classificacao < 1 || classificacao > 5) {
      return res.status(400).json({ error: 'A classificação tem de ser um número de 1 a 5' });
    }

    const comentario = String(req.body.comentario || '').trim().slice(0, 1000);

    const existente = await Review.findOne({ pedidoId: pedido._id });
    if (existente) {
      return res.status(409).json({ error: 'Este pedido já foi avaliado' });
    }

    try {
      await Review.create({
        pedidoId: pedido._id,
        servicoId: pedido.servicoId,
        clienteId: pedido.clienteId,
        prestadorId: pedido.prestadorId,
        classificacao,
        comentario,
      });
    } catch (error) {
      // O índice único em pedidoId é a última defesa contra dois cliques.
      if (error.code === 11000) {
        return res.status(409).json({ error: 'Este pedido já foi avaliado' });
      }
      throw error;
    }

    // Recalcula a média do prestador a partir de todas as avaliações.
    const [estatisticas] = await Review.aggregate([
      { $match: { prestadorId: pedido.prestadorId } },
      { $group: { _id: null, media: { $avg: '$classificacao' }, total: { $sum: 1 } } },
    ]);

    await ProviderProfile.findOneAndUpdate(
      { userId: pedido.prestadorId },
      {
        $set: {
          mediaAvaliacoes: Math.round((estatisticas?.media || 0) * 10) / 10,
          totalAvaliacoes: estatisticas?.total || 0,
        },
        $setOnInsert: { bio: '', zona: '' },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );

    res.status(201).json(await pedidoHidratado(pedido._id));
  } catch (error) {
    console.error('Erro ao avaliar pedido:', error.message);
    res.status(500).json({ error: 'Erro ao avaliar pedido' });
  }
});

// Só o cliente e o prestador do pedido podem ler/escrever na conversa.
async function pedidoDoParticipante(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  const pedido = await Order.findById(req.params.id).select('clienteId prestadorId').lean();
  if (!pedido) return null;
  const uid = req.user?.uid;
  if (uid !== pedido.clienteId && uid !== pedido.prestadorId && !(await eAdmin(uid))) return null;
  return pedido;
}

// GET /api/orders/:id/mensagens - Conversa do pedido (mais recentes primeiro na query, cronológico na resposta).
// ?limite=100 (máx. 200) e paginação por cursor ?antes=<id da mensagem mais antiga recebida>.
router.get('/:id/mensagens', requireAuth, async (req, res) => {
  try {
    const pedido = await pedidoDoParticipante(req);
    if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado ou sem acesso' });

    const limiteBruto = req.query.limite ?? req.query.limit;
    let limite = 100;
    if (limiteBruto !== undefined) {
      limite = Number(limiteBruto);
      if (!Number.isInteger(limite) || limite <= 0) {
        return res.status(400).json({ error: 'Limite inválido' });
      }
      limite = Math.min(limite, 200);
    }

    const filtro = { pedidoId: pedido._id };
    if (req.query.antes !== undefined) {
      if (!mongoose.isValidObjectId(req.query.antes)) {
        return res.status(400).json({ error: 'Cursor de mensagens inválido' });
      }
      const cursor = await Message.findOne({ _id: req.query.antes, pedidoId: pedido._id })
        .select('createdAt _id')
        .lean();
      if (!cursor) return res.status(400).json({ error: 'Cursor de mensagens inválido' });
      filtro.$or = [
        { createdAt: { $lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, _id: { $lt: cursor._id } },
      ];
    }

    const recentes = await Message.find(filtro)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limite + 1)
      .lean();
    const temAnteriores = recentes.length > limite;
    const mensagens = recentes.slice(0, limite).reverse();

    const uids = [...new Set(mensagens.map((m) => m.remetenteUid))];
    const utilizadores = await User.find({ uid: { $in: uids } }).select('uid name role').lean();
    const nomePorUid = new Map(
      utilizadores.map((u) => [
        u.uid,
        u.role === 'admin' ? 'Administração (suporte)' : u.name || 'Participante',
      ])
    );

    res.set('X-Tem-Mensagens-Anteriores', String(temAnteriores));
    res.json(
      mensagens.map((mensagem) => ({
        _id: mensagem._id,
        texto: mensagem.texto,
        criadoEm: mensagem.createdAt,
        remetenteUid: mensagem.remetenteUid,
        remetenteNome: nomePorUid.get(mensagem.remetenteUid) || 'Participante',
      }))
    );
  } catch (error) {
    console.error('Erro ao ler mensagens:', error.message);
    res.status(500).json({ error: 'Erro ao ler mensagens' });
  }
});

// POST /api/orders/:id/mensagens - Enviar mensagem no pedido.
router.post('/:id/mensagens', requireAuth, requireEmailVerified, async (req, res) => {
  try {
    const pedido = await pedidoDoParticipante(req);
    if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado ou sem acesso' });

    const texto = String(req.body?.texto ?? '').trim();
    if (!texto) return res.status(400).json({ error: 'A mensagem não pode ficar vazia' });
    if (texto.length > 2000) return res.status(400).json({ error: 'A mensagem é demasiado longa' });

    const mensagem = await Message.create({
      pedidoId: pedido._id,
      remetenteUid: req.user.uid,
      texto,
    });

    const ehAdmin =
      req.user.uid !== pedido.clienteId &&
      req.user.uid !== pedido.prestadorId &&
      (await eAdmin(req.user.uid));

    const nomeRemetente = ehAdmin ? 'Administração (suporte)' : req.user.name || 'Participante';

    await registarNotificacoes(
      destinatariosAviso(pedido, req.user.uid).map((uid) => ({
        userId: uid,
        tipo: 'mensagem',
        titulo: 'Nova mensagem no pedido',
        texto: `${nomeRemetente}: ${texto.slice(0, 120)}`,
        pedidoId: pedido._id,
      })),
      'mensagem'
    );

    res.status(201).json({
      _id: mensagem._id,
      texto: mensagem.texto,
      criadoEm: mensagem.createdAt,
      remetenteUid: mensagem.remetenteUid,
      remetenteNome: nomeRemetente,
    });
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error.message);
    res.status(500).json({ error: 'Erro ao enviar mensagem' });
  }
});

module.exports = router;
