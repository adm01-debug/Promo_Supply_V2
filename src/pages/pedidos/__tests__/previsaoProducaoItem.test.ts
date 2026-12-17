import { describe, it, expect } from 'vitest';
import {
  PREVISAO_MAXIMA_DIAS,
  diasAtePrevisao,
  erroDaPrevisao,
  inputParaPrevisao,
  previsaoAtrasada,
  previsaoParaInput,
  rotuloDaPrevisao,
} from '../previsaoProducaoItem';

const agora = new Date(2026, 5, 15, 10, 0, 0); // 15/06/2026, horario local

describe('previsaoParaInput', () => {
  it('sem previsao devolve campo vazio, nao a data de hoje', () => {
    expect(previsaoParaInput(null)).toBe('');
    expect(previsaoParaInput(undefined)).toBe('');
    expect(previsaoParaInput('')).toBe('');
  });

  it('data invalida nao vira NaN no campo', () => {
    expect(previsaoParaInput('nao e data')).toBe('');
  });

  it('usa o dia local, nao o dia UTC', () => {
    const local = new Date(2026, 5, 15, 0, 0, 0).toISOString();
    expect(previsaoParaInput(local)).toBe('2026-06-15');
  });
});

describe('inputParaPrevisao', () => {
  it('grava meia-noite LOCAL: o dia volta igual ao digitado', () => {
    const iso = inputParaPrevisao('2026-06-15');
    expect(iso).not.toBeNull();
    const d = new Date(iso as string);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(5);
    expect(d.getDate()).toBe(15);
    expect(previsaoParaInput(iso)).toBe('2026-06-15');
  });

  it('valor fora do formato nao vira data', () => {
    expect(inputParaPrevisao('15/06/2026')).toBeNull();
    expect(inputParaPrevisao('')).toBeNull();
  });
});

describe('erroDaPrevisao', () => {
  it('campo vazio e valido: limpar a previsao e permitido', () => {
    expect(erroDaPrevisao('', agora)).toBeNull();
    expect(erroDaPrevisao('   ', agora)).toBeNull();
  });

  it('data no formato errado e barrada', () => {
    expect(erroDaPrevisao('15/06/2026', agora)).toBe('Data inválida.');
  });

  it('data passada e aceita: o comprador registra previsao vencida para o atraso aparecer', () => {
    expect(erroDaPrevisao('2026-06-01', agora)).toBeNull();
  });

  it(`passar de ${PREVISAO_MAXIMA_DIAS} dias e erro de digitacao`, () => {
    const longe = new Date(agora.getTime());
    longe.setDate(longe.getDate() + PREVISAO_MAXIMA_DIAS + 1);
    const erro = erroDaPrevisao(previsaoParaInput(longe.toISOString()), agora);
    expect(erro).toContain(String(PREVISAO_MAXIMA_DIAS));
  });

  it('no limite exato ainda e valido', () => {
    const limite = new Date(agora.getTime());
    limite.setDate(limite.getDate() + PREVISAO_MAXIMA_DIAS - 1);
    expect(erroDaPrevisao(previsaoParaInput(limite.toISOString()), agora)).toBeNull();
  });
});

describe('previsaoAtrasada', () => {
  it('sem previsao nao ha atraso a mostrar', () => {
    expect(previsaoAtrasada(null, 'em_producao', agora)).toBe(false);
  });

  it('previsao vencida com item ainda em producao e atraso', () => {
    expect(previsaoAtrasada(inputParaPrevisao('2026-06-10'), 'em_producao', agora)).toBe(true);
  });

  it('item concluido nunca aparece atrasado', () => {
    expect(previsaoAtrasada(inputParaPrevisao('2026-06-10'), 'concluido', agora)).toBe(false);
  });

  it('previsao para hoje so vence quando o dia virar', () => {
    expect(previsaoAtrasada(inputParaPrevisao('2026-06-15'), 'em_producao', agora)).toBe(false);
    const amanha = new Date(2026, 5, 16, 0, 1, 0);
    expect(previsaoAtrasada(inputParaPrevisao('2026-06-15'), 'em_producao', amanha)).toBe(true);
  });
});

describe('diasAtePrevisao', () => {
  it('conta dia cheio para frente e para tras', () => {
    expect(diasAtePrevisao(inputParaPrevisao('2026-06-15') as string, agora)).toBe(0);
    expect(diasAtePrevisao(inputParaPrevisao('2026-06-18') as string, agora)).toBe(3);
    expect(diasAtePrevisao(inputParaPrevisao('2026-06-12') as string, agora)).toBe(-3);
  });
});

describe('rotuloDaPrevisao', () => {
  it('sem previsao nao inventa rotulo', () => {
    expect(rotuloDaPrevisao(null, 'em_producao', agora)).toBeNull();
  });

  it('diz o atraso em dias, no singular e no plural', () => {
    expect(rotuloDaPrevisao(inputParaPrevisao('2026-06-14'), 'em_producao', agora)).toBe('1 dia de atraso');
    expect(rotuloDaPrevisao(inputParaPrevisao('2026-06-10'), 'em_producao', agora)).toBe('5 dias de atraso');
  });

  it('avisa quando vence hoje e quanto falta', () => {
    expect(rotuloDaPrevisao(inputParaPrevisao('2026-06-15'), 'pendente', agora)).toBe('Vence hoje');
    expect(rotuloDaPrevisao(inputParaPrevisao('2026-06-16'), 'pendente', agora)).toBe('Faltam 1 dia');
    expect(rotuloDaPrevisao(inputParaPrevisao('2026-06-20'), 'pendente', agora)).toBe('Faltam 5 dias');
  });

  it('item concluido mostra Concluido no lugar do atraso', () => {
    expect(rotuloDaPrevisao(inputParaPrevisao('2026-06-10'), 'concluido', agora)).toBe('Concluído');
  });
});
