import { describe, expect, it } from 'vitest';
import { statusSlaKanban } from '../kanbanSla';

/**
 * `solicitacoes.data_necessidade` e uma coluna DATE ("2026-12-26", sem hora).
 * `new Date("2026-12-26")` e meia-noite **UTC**, que no Brasil (UTC-3) e 21h do
 * dia 25 -- entao a solicitacao nascia vencida antes mesmo do dia comecar, e
 * seguia vermelha o dia inteiro em que ainda estava no prazo.
 *
 * O prazo de uma data sem hora e o FIM do dia pedido, no fuso de quem olha.
 */
describe('statusSlaKanban: prazo de data sem hora', () => {
  const base = { status: 'em_andamento', createdAt: '2026-12-26T09:00:00-03:00' };

  it('prazo para HOJE nao esta vencido antes do dia comecar, mas fica critico ainda no dia', () => {
    // E050: "data de necessidade hoje ou amanha -> critico". O card nao pode
    // nascer vermelho na vespera (defeito 1453), mas durante o dia em que o
    // prazo cai ele precisa gritar: a compra ainda tem de ser cotada e aprovada.
    const vespera = new Date(2026, 11, 25, 22, 0, 0);
    expect(statusSlaKanban({ ...base, dataNecessidade: '2026-12-26', agora: vespera })).not.toBe('critical');

    const duranteODia = new Date(2026, 11, 26, 10, 0, 0);
    expect(statusSlaKanban({ ...base, dataNecessidade: '2026-12-26', agora: duranteODia })).toBe('critical');
  });

  it('prazo para HOJE segue critico as 23h', () => {
    const agora = new Date(2026, 11, 26, 23, 0, 0);
    expect(statusSlaKanban({ ...base, dataNecessidade: '2026-12-26', agora })).toBe('critical');
  });

  it('prazo para HOJE nao vence na noite do dia ANTERIOR', () => {
    // Era aqui que `new Date("2026-12-26")` (= 25/12 21h local) ja virava vencido.
    const agora = new Date(2026, 11, 25, 22, 0, 0);
    expect(statusSlaKanban({ ...base, dataNecessidade: '2026-12-26', agora })).not.toBe('critical');
  });

  it('prazo de ONTEM esta vencido', () => {
    const agora = new Date(2026, 11, 26, 10, 0, 0);
    expect(statusSlaKanban({ ...base, dataNecessidade: '2026-12-25', agora })).toBe('critical');
  });

  it('data com hora explicita continua respeitada', () => {
    const agora = new Date(2026, 11, 26, 10, 0, 0);
    const jaPassou = statusSlaKanban({ ...base, dataNecessidade: '2026-12-26T08:00:00-03:00', agora });
    expect(jaPassou).toBe('critical');
  });

  it('concluida nunca fica critica, mesmo com prazo vencido', () => {
    const agora = new Date(2026, 11, 26, 10, 0, 0);
    expect(statusSlaKanban({ status: 'concluida', createdAt: base.createdAt, dataNecessidade: '2020-01-01', agora })).toBe('ok');
  });
});
