const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularDuracao } = require('../utils/duracao');

test('fixo usa tempo_base e arredonda para múltiplos de 15', () => {
  assert.equal(calcularDuracao({ tipo: 'fixo', tempo_base: 45 }, {}).tempoTotal, 45);
  assert.equal(calcularDuracao({ tipo: 'fixo', tempo_base: 46 }, {}).tempoTotal, 60);
});

test('por_m2 soma fator por área e arredonda por cima', () => {
  const r = calcularDuracao({ tipo: 'por_m2', tempo_base: 30, fator: 0.5 }, { area: 80 });
  assert.equal(r.tempoBruto, 70);
  assert.equal(r.tempoTotal, 75);
});

test('opcoes soma minutos extra da opção', () => {
  const r = calcularDuracao(
    { tipo: 'opcoes', tempo_base: 45, opcoes: { Ligeiro: 0, SUV: 20 } },
    { opcao: 'SUV' }
  );
  assert.equal(r.extra, 20);
  assert.equal(r.tempoTotal, 75);
});

test('valores inválidos lançam erro 400 distinguível', () => {
  const casos = [
    () => calcularDuracao({ tipo: 'fixo', tempo_base: 0 }, {}),
    () => calcularDuracao({ tipo: 'fixo', tempo_base: 541 }, {}),
    () => calcularDuracao({ tipo: 'fixo', tempo_base: 'abc' }, {}),
    () => calcularDuracao({ tipo: 'por_m2', tempo_base: 30, fator: 0 }, { area: 10 }),
    () => calcularDuracao({ tipo: 'por_m2', tempo_base: 30, fator: -1 }, { area: 10 }),
    () => calcularDuracao({ tipo: 'por_m2', tempo_base: 30, fator: 0.5 }, { area: 0 }),
    () => calcularDuracao({ tipo: 'por_m2', tempo_base: 30, fator: 0.5 }, { area: 10001 }),
    () => calcularDuracao({ tipo: 'por_m2', tempo_base: 30, fator: 0.5 }, { area: 'grande' }),
    () => calcularDuracao({ tipo: 'opcoes', tempo_base: 45, opcoes: { SUV: -5 } }, { opcao: 'SUV' }),
    () => calcularDuracao({ tipo: 'opcoes', tempo_base: 45, opcoes: { SUV: 20 } }, { opcao: 'Inexistente' }),
  ];
  for (const fn of casos) {
    assert.throws(fn, (erro) => erro.statusCode === 400);
  }
});
