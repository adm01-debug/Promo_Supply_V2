/**
 * Tarefa 205 (PM-E679): funcao unica para data sem hora.
 *
 * `parseLocalDate`/`formatDateBR` sao o caminho de tela, PDF e mensagem ao
 * fornecedor para valores "AAAA-MM-DD" (colunas DATE do Postgres). Valor com
 * hora continua sendo instante e segue o fuso local, sem mudanca.
 * Os testes rodam com TZ=America/Sao_Paulo (vitest.config.ts).
 */
import { describe, it, expect } from 'vitest';
import { formatDateBR, parseLocalDate } from '../dateUtils';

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
