import { describe, expect, it } from 'vitest';
import { diasAteData } from '../utils';

/**
 * Prazo vem de `solicitacoes.data_necessidade`, coluna DATE ("2026-12-26").
 * Os graficos de SLA faziam `Math.ceil((new Date(data) - agora) / DIA)`, que
 * tem dois erros: le a data como meia-noite UTC (no Brasil, 21h do dia
 * anterior) e mede em milissegundos, entao a contagem mudava conforme a HORA em
 * que se olhava o painel.
 *
 * Dia de prazo e dia de calendario: hoje = 0, ontem = -1, amanha = 1, a
 * qualquer hora do dia.
 */
describe('diasAteData', () => {
  it('prazo de hoje e 0 a qualquer hora do dia', () => {
    for (const hora of [0, 9, 15, 21, 23]) {
      const agora = new Date(2026, 11, 26, hora, 30);
      expect(diasAteData('2026-12-26', agora)).toBe(0);
    }
  });

  it('prazo de ontem e -1, inclusive de madrugada', () => {
    expect(diasAteData('2026-12-25', new Date(2026, 11, 26, 0, 10))).toBe(-1);
    expect(diasAteData('2026-12-25', new Date(2026, 11, 26, 23, 50))).toBe(-1);
  });

  it('prazo de amanha e 1, inclusive perto da meia-noite', () => {
    expect(diasAteData('2026-12-27', new Date(2026, 11, 26, 23, 50))).toBe(1);
    expect(diasAteData('2026-12-27', new Date(2026, 11, 26, 0, 5))).toBe(1);
  });

  it('conta dias de calendario a frente', () => {
    expect(diasAteData('2027-01-05', new Date(2026, 11, 26, 12))).toBe(10);
  });

  it('aceita data com hora explicita', () => {
    expect(diasAteData('2026-12-28T15:00:00-03:00', new Date(2026, 11, 26, 12))).toBe(2);
  });
});
