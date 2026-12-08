import { describe, expect, it } from 'vitest';
import {
  PRESETS_PARCELAS, descreverStatusNoFinanceiro, statusSoDoFinanceiro,
  validarParcelas, valoresDasParcelas, type TipoCompra,
} from '@/lib/pedidoPagamento';

describe('RB-008 · regras do pedido de pagamento', () => {
  it.each(Object.keys(PRESETS_PARCELAS) as TipoCompra[])('o padrao %s passa na validacao', (tipo) => {
    expect(validarParcelas(PRESETS_PARCELAS[tipo].parcelas)).toBeNull();
  });

  it('fabricado: 50/50 com saldo so apos triagem aprovada (DD-48)', () => {
    expect(PRESETS_PARCELAS.fabricado.parcelas).toEqual([
      { percentual: 50, gatilho: 'entrada' },
      { percentual: 50, gatilho: 'triagem_aprovada' },
    ]);
  });

  it('recusa soma diferente de 100%', () => {
    expect(validarParcelas([
      { percentual: 40, gatilho: 'entrada' },
      { percentual: 50, gatilho: 'recebimento_conferido' },
    ])).toContain('somam 90%');
  });

  it('recusa sinal acima de 50% quando ha saldo de triagem', () => {
    expect(validarParcelas([
      { percentual: 60, gatilho: 'entrada' },
      { percentual: 40, gatilho: 'triagem_aprovada' },
    ])).toContain('sinal vai até 50%');
  });

  it('importadora pode pagar 100% antes (condicao do fornecedor)', () => {
    expect(validarParcelas([{ percentual: 100, gatilho: 'entrada' }])).toBeNull();
  });

  it('recusa nenhuma parcela, mais de 12 e percentual zerado', () => {
    expect(validarParcelas([])).not.toBeNull();
    expect(validarParcelas(Array.from({ length: 13 }, () => ({ percentual: 100 / 13, gatilho: 'entrada' as const })))).not.toBeNull();
    expect(validarParcelas([{ percentual: 0, gatilho: 'entrada' }, { percentual: 100, gatilho: 'entrada' }])).not.toBeNull();
  });

  it('valores iguais aos do banco: arredonda e a ultima leva a sobra', () => {
    // Medido no Postgres descartavel: PED-1 de R$ 1000,01 em 50/50 virou 500,01 + 500,00.
    expect(valoresDasParcelas(1000.01, PRESETS_PARCELAS.fabricado.parcelas)).toEqual([500.01, 500]);
    expect(valoresDasParcelas(100, [
      { percentual: 33.33, gatilho: 'entrada' },
      { percentual: 33.33, gatilho: 'recebimento_conferido' },
      { percentual: 33.34, gatilho: 'recebimento_conferido' },
    ])).toEqual([33.33, 33.33, 33.34]);
  });

  it('aprovado, agendado, pago e parcial sao status do Financeiro', () => {
    expect(['aprovado', 'agendado', 'pago', 'parcial'].every(statusSoDoFinanceiro)).toBe(true);
    expect(['pendente', 'cancelado', 'atrasado'].some(statusSoDoFinanceiro)).toBe(false);
  });

  it('descreve o status visto pelo Supply com o gatilho da parcela', () => {
    expect(descreverStatusNoFinanceiro('pendente', 'triagem_aprovada'))
      .toBe('Pedido ao Financeiro, aguardando aprovação — Após triagem aprovada no Estoki');
    expect(descreverStatusNoFinanceiro('pago')).toBe('Pago pelo Financeiro');
  });
});
