// Validações partilhadas do backend. Erros desta camada são sempre 400 com
// mensagens em português dirigidas ao utilizador.

class ErroValidacao extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ErroValidacao';
    this.statusCode = 400;
    this.code = 'VALIDACAO';
  }
}

function numeroEstrito(valor, campo, { min, max, minExclusivo, inteiro = false } = {}) {
  let numero;
  if (typeof valor === 'number') {
    numero = valor;
  } else if (typeof valor === 'string' && valor.trim() !== '') {
    numero = Number(valor.trim());
  } else {
    throw new ErroValidacao(`${campo} tem de ser um número`);
  }

  if (!Number.isFinite(numero)) {
    throw new ErroValidacao(`${campo} tem de ser um número`);
  }
  if (inteiro && !Number.isInteger(numero)) {
    throw new ErroValidacao(`${campo} tem de ser um número inteiro`);
  }
  if (minExclusivo !== undefined && numero <= minExclusivo) {
    throw new ErroValidacao(`${campo} tem de ser maior do que ${minExclusivo}`);
  }
  if (min !== undefined && numero < min) {
    throw new ErroValidacao(`${campo} não pode ser menor do que ${min}`);
  }
  if (max !== undefined && numero > max) {
    throw new ErroValidacao(`${campo} não pode exceder ${max}`);
  }
  return numero;
}

function textoLimitado(valor, campo, { max, obrigatorio = false } = {}) {
  if (valor === undefined || valor === null) {
    if (obrigatorio) throw new ErroValidacao(`${campo} é obrigatório`);
    return '';
  }
  const texto = String(valor).trim();
  if (obrigatorio && !texto) throw new ErroValidacao(`${campo} é obrigatório`);
  if (max !== undefined && texto.length > max) {
    throw new ErroValidacao(`${campo} não pode exceder ${max} caracteres`);
  }
  return texto;
}

function validarImagens(valor) {
  if (!Array.isArray(valor) || valor.length < 1 || valor.length > 6) {
    throw new ErroValidacao('Adiciona entre 1 e 6 fotografias');
  }

  return valor.map((item) => {
    const texto = String(item || '').trim();
    let url;
    try {
      url = new URL(texto);
    } catch {
      throw new ErroValidacao('Cada fotografia tem de ser um URL válido do Cloudinary');
    }
    if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com') {
      throw new ErroValidacao('Cada fotografia tem de ser um URL https do Cloudinary');
    }
    return texto;
  });
}

function normalizarRegrasTempo(valor) {
  if (valor === undefined || valor === null) return undefined;
  if (typeof valor !== 'object' || Array.isArray(valor)) {
    throw new ErroValidacao('Regras de tempo inválidas');
  }

  const tipo = valor.tipo ?? 'fixo';
  if (!['fixo', 'por_m2', 'opcoes'].includes(tipo)) {
    throw new ErroValidacao('Tipo de regra de tempo inválido');
  }

  const tempoBase = numeroEstrito(valor.tempo_base, 'Tempo base', { minExclusivo: 0, max: 540 });
  const regras = { tipo, tempo_base: tempoBase };

  if (tipo === 'por_m2') {
    regras.fator = numeroEstrito(valor.fator, 'Fator por m²', { minExclusivo: 0 });
  }

  if (tipo === 'opcoes') {
    if (!valor.opcoes || typeof valor.opcoes !== 'object' || Array.isArray(valor.opcoes)) {
      throw new ErroValidacao('Introduz pelo menos uma opção de duração');
    }
    const entradas = Object.entries(valor.opcoes);
    if (entradas.length === 0) {
      throw new ErroValidacao('Introduz pelo menos uma opção de duração');
    }

    const opcoes = {};
    for (const [nome, minutos] of entradas) {
      const nomeLimpo = String(nome).trim();
      if (!nomeLimpo) throw new ErroValidacao('Cada opção precisa de um nome');
      const extra = numeroEstrito(minutos, `Minutos da opção ${nomeLimpo}`, { min: 0 });
      if (tempoBase + extra > 540) {
        throw new ErroValidacao('A duração total não pode exceder 540 minutos');
      }
      opcoes[nomeLimpo] = extra;
    }
    regras.opcoes = opcoes;
  }

  return regras;
}

module.exports = { ErroValidacao, numeroEstrito, textoLimitado, validarImagens, normalizarRegrasTempo };
