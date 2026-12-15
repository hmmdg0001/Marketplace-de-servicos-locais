const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizarRegrasTempo, validarImagens, textoLimitado, numeroEstrito } = require('../utils/validacao');

test('normalizarRegrasTempo aceita regras válidas', () => {
  assert.deepEqual(normalizarRegrasTempo({ tipo: 'fixo', tempo_base: 45 }), { tipo: 'fixo', tempo_base: 45 });
  assert.deepEqual(
    normalizarRegrasTempo({ tipo: 'por_m2', tempo_base: 30, fator: 0.5 }),
    { tipo: 'por_m2', tempo_base: 30, fator: 0.5 }
  );
  assert.deepEqual(
    normalizarRegrasTempo({ tipo: 'opcoes', tempo_base: 45, opcoes: { Ligeiro: 0, SUV: 20 } }),
    { tipo: 'opcoes', tempo_base: 45, opcoes: { Ligeiro: 0, SUV: 20 } }
  );
});

test('normalizarRegrasTempo rejeita valores inválidos com 400', () => {
  const casos = [
    { tipo: 'fixo', tempo_base: 0 },
    { tipo: 'fixo', tempo_base: 541 },
    { tipo: 'fixo', tempo_base: 'abc' },
    { tipo: 'fixo' },
    { tipo: 'por_m2', tempo_base: 30, fator: 0 },
    { tipo: 'por_m2', tempo_base: 30, fator: -1 },
    { tipo: 'opcoes', tempo_base: 45, opcoes: { SUV: -5 } },
    { tipo: 'opcoes', tempo_base: 530, opcoes: { SUV: 20 } },
    { tipo: 'opcoes', tempo_base: 45, opcoes: {} },
    { tipo: 'desconhecido', tempo_base: 45 },
  ];
  for (const caso of casos) {
    assert.throws(() => normalizarRegrasTempo(caso), (erro) => erro.statusCode === 400);
  }
});

test('validarImagens aceita 1 a 6 URLs Cloudinary https', () => {
  const url = 'https://res.cloudinary.com/agd59hox/image/upload/v1/serviperto/catalogo/x.jpg';
  assert.deepEqual(validarImagens([url]), [url]);
  assert.throws(() => validarImagens([]), (e) => e.statusCode === 400);
  assert.throws(() => validarImagens(Array(7).fill(url)), (e) => e.statusCode === 400);
  assert.throws(() => validarImagens(['http://res.cloudinary.com/x.jpg']), (e) => e.statusCode === 400);
  assert.throws(() => validarImagens(['https://example.com/x.jpg']), (e) => e.statusCode === 400);
});

test('textoLimitado e numeroEstrito não convertem erros para zero', () => {
  assert.equal(textoLimitado('  Olá  ', 'Título', { max: 120 }), 'Olá');
  assert.throws(() => textoLimitado('x'.repeat(121), 'Título', { max: 120 }), (e) => e.statusCode === 400);
  assert.equal(numeroEstrito('12.5', 'Preço'), 12.5);
  assert.throws(() => numeroEstrito('abc', 'Preço'), (e) => e.statusCode === 400);
  assert.throws(() => numeroEstrito(undefined, 'Preço'), (e) => e.statusCode === 400);
  assert.throws(() => numeroEstrito(100001, 'Preço', { max: 100000 }), (e) => e.statusCode === 400);
});
