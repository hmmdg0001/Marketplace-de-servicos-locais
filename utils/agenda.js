const { DateTime } = require('luxon');
const { ErroValidacao } = require('./validacao');

// Configuração da agenda mínima do MVP. Depois pode passar a ser por prestador.
// Toda a lógica usa Europe/Lisbon, independentemente do fuso do servidor.

const ZONA = 'Europe/Lisbon';
const HORA_ABERTURA = 9;
const HORA_FECHO = 18;
const PASSO_SLOT = 30; // minutos entre inícios possíveis
const BLOCO = 15; // minutos por documento de bloqueio
const DIAS_MAX_FUTURO = 90;

const ESTADOS_BLOQUEIO = ['Submetido', 'Aceite', 'Em execução', 'Aguarda confirmação'];

function paraLisboa(data) {
  return DateTime.fromJSDate(new Date(data), { zone: ZONA });
}

function diaUtil(data) {
  const dt = data instanceof DateTime ? data : paraLisboa(data);
  return dt.isValid && dt.weekday >= 1 && dt.weekday <= 5;
}

function minutosDesdeMeiaNoite(dt) {
  return dt.hour * 60 + dt.minute + dt.second / 60 + dt.millisecond / 60000;
}

function dentroDaJanela(inicio, duracaoMinutos) {
  const dt = inicio instanceof DateTime ? inicio : paraLisboa(inicio);
  if (!dt.isValid || !diaUtil(dt)) return false;

  const inicioMin = minutosDesdeMeiaNoite(dt);
  const fimMin = inicioMin + Number(duracaoMinutos);

  return inicioMin >= HORA_ABERTURA * 60 && fimMin <= HORA_FECHO * 60;
}

function diaEmLisboa(data) {
  const dt = data instanceof DateTime ? data : paraLisboa(data);
  return dt.isValid ? dt.toISODate() : null;
}

function validarInicio(inicioInput, duracaoMinutos, { agora = new Date() } = {}) {
  const dtInicio = paraLisboa(inicioInput);
  if (!dtInicio.isValid) {
    throw new ErroValidacao('Escolhe um horário válido para o serviço');
  }

  const dtAgora = paraLisboa(agora);
  if (dtInicio <= dtAgora) {
    throw new ErroValidacao('O horário tem de ser no futuro');
  }

  if (![0, 30].includes(dtInicio.minute) || dtInicio.second !== 0 || dtInicio.millisecond !== 0) {
    throw new ErroValidacao('O horário tem de estar alinhado a cada 30 minutos');
  }

  if (dtInicio > dtAgora.plus({ days: DIAS_MAX_FUTURO })) {
    throw new ErroValidacao(`Só podes marcar até ${DIAS_MAX_FUTURO} dias no futuro`);
  }

  if (!dentroDaJanela(dtInicio, duracaoMinutos)) {
    throw new ErroValidacao('O horário tem de ser num dia útil entre as 09h e as 18h');
  }

  return dtInicio.toJSDate();
}

function blocosDe15(inicio, fim) {
  const blocos = [];
  const atual = new Date(inicio);
  const fimData = new Date(fim);

  while (atual < fimData) {
    const proximo = new Date(atual.getTime() + BLOCO * 60 * 1000);
    blocos.push({ inicio: new Date(atual), fim: proximo });
    atual.setTime(proximo.getTime());
  }
  return blocos;
}

// Gera os inícios possíveis para uma data (YYYY-MM-DD em Lisboa), excluindo o passado.
function iniciosPossiveis(dataStr, duracaoMinutos, agora = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataStr || ''))) return [];

  const dia = DateTime.fromISO(String(dataStr), { zone: ZONA });
  if (!dia.isValid || !diaUtil(dia)) return [];

  const dtAgora = paraLisboa(agora);
  const ultimoMinuto = HORA_FECHO * 60 - Number(duracaoMinutos);
  const inicios = [];

  for (let min = HORA_ABERTURA * 60; min <= ultimoMinuto; min += PASSO_SLOT) {
    const candidato = dia.set({
      hour: Math.floor(min / 60),
      minute: min % 60,
      second: 0,
      millisecond: 0,
    });

    if (candidato.isValid && candidato > dtAgora) {
      inicios.push(candidato.toJSDate());
    }
  }

  return inicios;
}

module.exports = {
  ZONA,
  HORA_ABERTURA,
  HORA_FECHO,
  PASSO_SLOT,
  BLOCO,
  DIAS_MAX_FUTURO,
  ESTADOS_BLOQUEIO,
  diaUtil,
  dentroDaJanela,
  diaEmLisboa,
  validarInicio,
  blocosDe15,
  iniciosPossiveis,
};
