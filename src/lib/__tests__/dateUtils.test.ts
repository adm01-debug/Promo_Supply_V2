/**
 * Tarefa 205 (PM-E679): funcao unica para data sem hora.
 *
 * `parseLocalDate`/`formatDateBR` sao o caminho de tela, PDF e mensagem ao
 * fornecedor para valores "AAAA-MM-DD" (colunas DATE do Postgres). Valor com
 * hora continua sendo instante e segue o fuso local, sem mudanca.
 * Os testes rodam com TZ=America/Sao_Paulo (vitest.config.ts).
 */
import { describe, it, expect } from 'vitest';
import { isPast } from 'date-fns/isPast';
import { formatDateBR, isPastDay, parseLocalDate } from '../dateUtils';

describe('formatDateBR — data sem hora', () => {
  it('mostra o dia gravado no banco, nao o dia anterior', () => {
    expect(formatDateBR('2026-12-20')).toBe('20/12/2026');
    expect(formatDateBR('2024-12-31')).toBe('31/12/2024');
  });

  it('aceita padrao alternativo mantendo o dia', () => {
    expect(formatDateBR('2026-12-20', 'dd/MM')).toBe('20/12');
  });

  it('devolve o fallback quando nao ha data', () => {
    expect(formatDateBR(null)).toBe('—');
    expect(formatDateBR('', 'dd/MM/yyyy', 'Sem base')).toBe('Sem base');
  });
});

describe('formatDateBR — valor com hora', () => {
  it('continua respeitando o fuso local do instante', () => {
    // 02:30Z e 23:30 do dia 30 em Sao Paulo: horario com fuso nao muda de dia.
    expect(formatDateBR('2024-12-31T02:30:00Z')).toBe('30/12/2024');
  });
});

describe('parseLocalDate', () => {
  it('ancora a data sem hora na meia-noite local', () => {
    const d = parseLocalDate('2026-12-20');

    expect(d?.getFullYear()).toBe(2026);
    expect(d?.getMonth()).toBe(11);
    expect(d?.getDate()).toBe(20);
    expect(d?.getHours()).toBe(0);
  });

  it('devolve null para valor vazio ou invalido', () => {
    expect(parseLocalDate(null)).toBeNull();
    expect(parseLocalDate('nao-e-data')).toBeNull();
  });
});

describe('isPastDay — atraso so depois que o dia do prazo termina', () => {
  const agora = (iso: string) => new Date(iso);

  it('vespera do prazo: nao esta atrasado', () => {
    expect(isPastDay('2026-12-20', agora('2026-12-19T18:00:00-03:00'))).toBe(false);
  });

  it('no dia do prazo, em qualquer hora (inclusive fim do dia): nao esta atrasado', () => {
    expect(isPastDay('2026-12-20', agora('2026-12-20T00:00:01-03:00'))).toBe(false);
    expect(isPastDay('2026-12-20', agora('2026-12-20T09:30:00-03:00'))).toBe(false);
    expect(isPastDay('2026-12-20', agora('2026-12-20T23:59:59-03:00'))).toBe(false);
  });

  it('dia seguinte ao prazo: esta atrasado', () => {
    expect(isPastDay('2026-12-20', agora('2026-12-21T00:00:01-03:00'))).toBe(true);
  });

  it('o `isPast` antigo marcava atrasado no proprio dia do prazo', () => {
    // Regressao documentada: meia-noite local do dia do prazo ja e passado.
    expect(isPast(parseLocalDate('2026-12-20')!)).toBe(true);
    expect(isPastDay('2026-12-20', agora('2026-12-20T09:30:00-03:00'))).toBe(false);
  });

  it('sem data valida: nunca atrasado', () => {
    expect(isPastDay(null, agora('2026-12-21T12:00:00-03:00'))).toBe(false);
    expect(isPastDay(undefined, agora('2026-12-21T12:00:00-03:00'))).toBe(false);
  });
});
