// Cálculo centralizado da duração dos serviços. O backend é sempre a fonte da
// verdade: o frontend usa a mesma regra apenas para mostrar uma estimativa.

const { ErroValidacao, numeroEstrito, normalizarRegrasTempo } = require('./validacao');

const MULTIPLO = 15;

function arredondarPorCima(minutos) {
  return Math.ceil(Number(minutos) / MULTIPLO) * MULTIPLO;
}

/**
 * Calcula a duração total de um serviço a partir das regras guardadas no serviço
 * e dos parâmetros escolhidos pelo cliente.
 *
 * @param {object} regras  { tipo, tempo_base, fator?, opcoes? }
 * @param {object} input   { area? } para por_m2, { opcao? } para opcoes
 * @returns {{ tipo: string, tempoBase: number, extra: number, tempoBruto: number, tempoTotal: number }}
 */
function calcularDuracao(regrasEntrada, input = {}) {
  const regras = normalizarRegrasTempo(regrasEntrada || { tipo: 'fixo', tempo_base: 60 });
  const { tipo, tempo_base: tempoBase } = regras;

  let extra = 0;

  if (tipo === 'por_m2') {
    const area = numeroEstrito(input.area, 'Área', { minExclusivo: 0, max: 10000 });
    extra = regras.fator * area;
  } else if (tipo === 'opcoes') {
    const opcao = String(input.opcao ?? '');
    const opcoes = regras.opcoes || {};
    const valor = opcoes instanceof Map ? opcoes.get(opcao) : opcoes[opcao];
    if (valor === undefined) {
      throw new ErroValidacao('Escolhe uma opção válida para calcular a duração');
    }
    extra = numeroEstrito(valor, 'Minutos da opção', { min: 0 });
  }

  const tempoBruto = tempoBase + extra;
  const tempoTotal = arredondarPorCima(tempoBruto);

  if (tempoTotal < 15 || tempoTotal > 540) {
    throw new ErroValidacao('A duração total tem de ficar entre 15 e 540 minutos');
  }

  return {
    tipo,
    tempoBase,
    extra,
    tempoBruto,
    tempoTotal,
  };
}

module.exports = { calcularDuracao, arredondarPorCima, MULTIPLO };
