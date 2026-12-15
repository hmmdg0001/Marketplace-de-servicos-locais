const express = require('express');
const router = express.Router();
const { requireAuth } = require('../config/firebase');
const { requireEmailVerified } = require('../middleware/roles');
const cloudinary = require('../config/cloudinary');
const User = require('../models/user');

const PASTAS_PERMITIDAS = ['servicos'];

// POST /api/upload/assinatura - Devolve parâmetros assinados para upload direto ao Cloudinary.
// O frontend faz upload direto do browser → Cloudinary e recebe a URL segura.
router.post('/assinatura', requireAuth, requireEmailVerified, async (req, res) => {
  try {
    const pasta = req.body?.pasta ?? 'servicos';
    if (!PASTAS_PERMITIDAS.includes(pasta)) {
      return res.status(400).json({ error: 'Pasta inválida' });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `serviperto/${pasta}/${req.user.uid}`;

    // O Cloudinary não assina resource_type (vai no URL /image/upload).
    // allowed_formats tem de entrar na assinatura e no FormData.
    const paramsToSign = {
      timestamp,
      folder,
      allowed_formats: 'jpg,png,webp',
    };

    const signature = cloudinary.utils.api_sign_request(paramsToSign, cloudinary.config().api_secret);

    res.json({
      cloudName: cloudinary.config().cloud_name,
      apiKey: cloudinary.config().api_key,
      timestamp,
      signature,
      folder,
      allowed_formats: paramsToSign.allowed_formats,
    });
  } catch (error) {
    console.error('Erro ao gerar assinatura Cloudinary:', error.message);
    res.status(500).json({ error: 'Erro ao preparar upload' });
  }
});

// DELETE /api/upload - Apaga uma imagem do Cloudinary (só dono ou admin).
// O publicId vai no body porque contém barras: { "publicId": "serviperto/servicos/<uid>/..." }
router.delete('/', requireAuth, async (req, res) => {
  try {
    const publicId = String(req.body?.publicId || '').trim();

    if (!publicId || publicId.startsWith('/') || publicId.includes('\\') || publicId.split('/').includes('..')) {
      return res.status(400).json({ error: 'publicId inválido' });
    }

    const dbUser = await User.findOne({ uid: req.user.uid }).select('role').lean();
    const ehAdmin = dbUser?.role === 'admin';

    if (!ehAdmin) {
      const prefixoPermitido = PASTAS_PERMITIDAS.map((pasta) => `serviperto/${pasta}/${req.user.uid}/`);
      if (!prefixoPermitido.some((prefixo) => publicId.startsWith(prefixo))) {
        return res.status(403).json({ error: 'Não tens permissão para apagar esta imagem' });
      }
    }

    await cloudinary.uploader.destroy(publicId);
    res.json({ success: true });
  } catch (error) {
    console.error('Erro ao apagar imagem:', error.message);
    res.status(500).json({ error: 'Erro ao apagar imagem' });
  }
});

module.exports = router;
