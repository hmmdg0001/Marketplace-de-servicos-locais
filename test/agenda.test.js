const test = require('node:test');
const assert = require('node:assert/strict');
const { dentroDaJanela, iniciosPossiveis, validarInicio, diaEmLisboa } = require('../utils/agenda');

test('janela 09–18h é interpretada em Europe/Lisbon', () => {
  // 2026-03-30 (segunda após mudança de hora): 09h00 em Lisboa = 08:00Z (WEST, UTC+1)
  assert.equal(dentroDaJanela(new Date('2026-03-30T08:00:00.000Z'), 45), true);
  // 08h00 em Lisboa (07:00Z) está antes da abertura
  assert.equal(dentroDaJanela(new Date('2026-03-30T07:00:00.000Z'), 45), false);
  // Inverno (WET, UTC+0): 09h00 em Lisboa = 09:00Z
  assert.equal(dentroDaJanela(new Date('2026-01-05T09:00:00.000Z'), 45), true);
});

test('iniciosPossiveis gera slots às 09h de Lisboa, não do servidor', () => {
  const antes = new Date('2026-03-29T00:00:00.000Z');
  const slots = iniciosPossiveis('2026-03-30', 45, antes);
  assert.equal(slots[0].toISOString(), '2026-03-30T08:00:00.000Z');
  assert.equal(slots[slots.length - 1].toISOString(), '2026-03-30T16:00:00.000Z');
});

test('dias de mudança de hora e fins de semana não têm slots', () => {
  const antes = new Date('2026-03-01T00:00:00.000Z');
  assert.deepEqual(iniciosPossiveis('2026-03-29', 45, antes), []); // domingo, início horário de verão
  assert.deepEqual(iniciosPossiveis('2026-10-25', 45, antes), []); // domingo, fim horário de verão
  assert.deepEqual(iniciosPossiveis('2026-04-04', 45, antes), []); // sábado
  assert.deepEqual(iniciosPossiveis('2026-04-05', 45, antes), []); // domingo
});

test('validarInicio exige futuro e alinhamento de 30 minutos', () => {
  const agora = new Date('2026-03-28T10:00:00.000Z');
  assert.throws(() => validarInicio('2026-03-30T08:15:00.000Z', 45, { agora }), (e) => e.statusCode === 400);
  assert.throws(() => validarInicio('2026-03-27T08:00:00.000Z', 45, { agora }), (e) => e.statusCode === 400);
  assert.throws(() => validarInicio('2026-04-02T08:00:00.000Z', 45, { agora: new Date('2026-01-01T00:00:00.000Z') }), (e) => e.statusCode === 400);
  const ok = validarInicio('2026-03-30T08:00:00.000Z', 45, { agora });
  assert.equal(ok.toISOString(), '2026-03-30T08:00:00.000Z');
});

test('diaEmLisboa devolve o dia civil em Lisboa', () => {
  assert.equal(diaEmLisboa(new Date('2026-03-30T23:30:00.000Z')), '2026-03-31');
  assert.equal(diaEmLisboa(new Date('2026-01-05T12:00:00.000Z')), '2026-01-05');
});
