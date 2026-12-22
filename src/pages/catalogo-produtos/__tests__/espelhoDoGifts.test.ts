import { describe, it, expect } from 'vitest';
import {
  HORAS_LIMITE_DO_ESPELHO,
  estadoDoEspelho,
  idadeEmHoras,
  rotuloDaIdade,
  rotuloDaOrigem,
} from '../espelhoDoGifts';

const agora = new Date('2026-12-17T12:00:00.000Z');
/** ISO de N horas atras. */
const horasAtras = (h: number) => new Date(agora.getTime() - h * 3600000).toISOString();

describe('idadeEmHoras', () => {
  it('sem data nao inventa idade', () => {
    expect(idadeEmHoras(null, agora)).toBeNull();
    expect(idadeEmHoras(undefined, agora)).toBeNull();
    expect(idadeEmHoras('nao e data', agora)).toBeNull();
  });

  it('conta horas inteiras e nunca negativo', () => {
    expect(idadeEmHoras(horasAtras(3), agora)).toBe(3);
    expect(idadeEmHoras(horasAtras(49), agora)).toBe(49);
    // Data no futuro (relogio do banco adiantado) vira 0, nao -2.
    expect(idadeEmHoras(new Date(agora.getTime() + 7200000).toISOString(), agora)).toBe(0);
  });
});

describe('rotuloDaIdade', () => {
  it('traduz a idade sem obrigar o usuario a fazer conta', () => {
    expect(rotuloDaIdade(null)).toBe('nunca');
    expect(rotuloDaIdade(0)).toBe('há menos de 1 h');
    expect(rotuloDaIdade(5)).toBe('há 5 h');
    expect(rotuloDaIdade(23)).toBe('há 23 h');
    expect(rotuloDaIdade(24)).toBe('há 1 dia');
    expect(rotuloDaIdade(72)).toBe('há 3 dias');
  });
});

describe('estadoDoEspelho', () => {
  it('organizacao sem produto do PIM nao e cobrada de espelho atrasado', () => {
    expect(estadoDoEspelho({ do_gifts: 0, espelho_mais_recente: null, espelho_mais_antigo: null }, agora).situacao)
      .toBe('sem-espelho');
    expect(estadoDoEspelho(null, agora).situacao).toBe('sem-espelho');
    expect(estadoDoEspelho(undefined, agora).situacao).toBe('sem-espelho');
  });

  it('cron do dia ja rodou: espelho em dia', () => {
    const e = estadoDoEspelho(
      { do_gifts: 120, espelho_mais_recente: horasAtras(6), espelho_mais_antigo: horasAtras(6) },
      agora,
    );
    expect(e.situacao).toBe('em-dia');
    expect(e.texto).toContain('há 6 h');
    expect(e.texto).toContain('120 produtos');
    expect(e.horas).toBe(6);
  });

  it(`passou de ${HORAS_LIMITE_DO_ESPELHO}h: a sincronizacao diaria nao rodou`, () => {
    const e = estadoDoEspelho(
      {
        do_gifts: 120,
        espelho_mais_recente: horasAtras(HORAS_LIMITE_DO_ESPELHO + 1),
        espelho_mais_antigo: horasAtras(HORAS_LIMITE_DO_ESPELHO + 1),
      },
      agora,
    );
    expect(e.situacao).toBe('atrasado');
    expect(e.texto).toContain('não rodou');
    expect(e.texto).toContain('velhos');
  });

  it('no limite exato ainda nao acusa atraso: a execucao do dia pode estar na fila', () => {
    const e = estadoDoEspelho(
      {
        do_gifts: 5,
        espelho_mais_recente: horasAtras(HORAS_LIMITE_DO_ESPELHO),
        espelho_mais_antigo: horasAtras(HORAS_LIMITE_DO_ESPELHO),
      },
      agora,
    );
    expect(e.situacao).toBe('em-dia');
  });

  it('produto do PIM sem data de sincronizacao e avisado como risco, nao como em dia', () => {
    const e = estadoDoEspelho({ do_gifts: 3, espelho_mais_recente: null, espelho_mais_antigo: null }, agora);
    expect(e.situacao).toBe('nunca');
    expect(e.texto).toContain('sem data de sincronização');
    expect(e.horas).toBeNull();
  });

  it('espelho novo no geral mas com produto esquecido para tras mostra o detalhe', () => {
    const e = estadoDoEspelho(
      { do_gifts: 200, espelho_mais_recente: horasAtras(4), espelho_mais_antigo: horasAtras(240) },
      agora,
    );
    expect(e.situacao).toBe('em-dia');
    expect(e.detalhe).toBe('Produto mais atrasado da cópia: há 10 dias.');
  });

  it('sem produto esquecido nao inventa segunda linha', () => {
    const e = estadoDoEspelho(
      { do_gifts: 200, espelho_mais_recente: horasAtras(4), espelho_mais_antigo: horasAtras(5) },
      agora,
    );
    expect(e.detalhe).toBeNull();
  });

  it('um produto so fala no singular', () => {
    expect(estadoDoEspelho({ do_gifts: 1, espelho_mais_recente: horasAtras(2), espelho_mais_antigo: horasAtras(2) }, agora).texto)
      .toContain('1 produto do PIM');
  });
});

describe('rotuloDaOrigem', () => {
  it('separa a copia do PIM do cadastro local', () => {
    expect(rotuloDaOrigem('gifts')).toBe('Promo Gifts V4');
    expect(rotuloDaOrigem('manual')).toBe('Cadastro local');
    expect(rotuloDaOrigem(null)).toBe('Cadastro local');
  });
});
