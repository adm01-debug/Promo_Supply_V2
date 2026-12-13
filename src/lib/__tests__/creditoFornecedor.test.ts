import { describe, expect, it } from 'vitest';
import {
  calcularAbatimentoCredito,
  creditoVencido,
  separarCreditosPorValidade,
  mensagemAbatimentoBloqueado,
  statusAbatimentoAlcancavel,
  statusAlvoAbatimento,
} from '@/lib/creditoFornecedor';

describe('calcularAbatimentoCredito', () => {
  it('acumula o valor utilizado em vez de substituir', () => {
    expect(calcularAbatimentoCredito({ saldo: 80, valor_utilizado: 20 }, 30)).toEqual({
      valor_utilizado: 50,
      saldo: 50,
      status: 'ativo',
    });
  });

  it('marca o credito como utilizado quando o saldo zera', () => {
    expect(calcularAbatimentoCredito({ saldo: 40, valor_utilizado: 60 }, 40)).toEqual({
      valor_utilizado: 100,
      saldo: 0,
      status: 'utilizado',
    });
  });

  it('nunca deixa o saldo negativo', () => {
    expect(calcularAbatimentoCredito({ saldo: 10, valor_utilizado: 0 }, 25)).toEqual({
      valor_utilizado: 25,
      saldo: 0,
      status: 'utilizado',
    });
  });

  it('trata valor_utilizado nulo como zero', () => {
    expect(
      calcularAbatimentoCredito({ saldo: 100, valor_utilizado: null as unknown as number }, 10).valor_utilizado,
    ).toBe(10);
  });
});

describe('statusAlvoAbatimento', () => {
  it('quita quando o pago alcanca o total', () => {
    expect(statusAlvoAbatimento(100, 100)).toBe('pago');
    expect(statusAlvoAbatimento(120, 100)).toBe('pago');
  });

  it('fica parcial quando ainda falta valor', () => {
    expect(statusAlvoAbatimento(99.99, 100)).toBe('parcial');
  });
});

describe('statusAbatimentoAlcancavel', () => {
  it('permite quitar um pagamento aprovado, agendado ou atrasado', () => {
    expect(statusAbatimentoAlcancavel('aprovado', 100, 100)).toBe('pago');
    expect(statusAbatimentoAlcancavel('agendado', 100, 100)).toBe('pago');
    expect(statusAbatimentoAlcancavel('atrasado', 100, 100)).toBe('pago');
    expect(statusAbatimentoAlcancavel('parcial', 100, 100)).toBe('pago');
  });

  it('bloqueia quitar um pagamento pendente (exige aprovacao), cancelado ou concluido', () => {
    expect(statusAbatimentoAlcancavel('pendente', 100, 100)).toBeNull();
    expect(statusAbatimentoAlcancavel('cancelado', 100, 100)).toBeNull();
    expect(statusAbatimentoAlcancavel('concluido', 100, 100)).toBeNull();
  });

  it('permite parcial a partir de aprovado, agendado e atrasado (matriz do banco na etapa 123)', () => {
    expect(statusAbatimentoAlcancavel('pendente', 10, 100)).toBeNull();
    expect(statusAbatimentoAlcancavel('aprovado', 10, 100)).toBe('parcial');
    expect(statusAbatimentoAlcancavel('agendado', 10, 100)).toBe('parcial');
    expect(statusAbatimentoAlcancavel('atrasado', 10, 100)).toBe('parcial');
    expect(statusAbatimentoAlcancavel('parcial', 10, 100)).toBe('parcial');
    expect(statusAbatimentoAlcancavel('cancelado', 10, 100)).toBeNull();
    // o banco aceita pago -> parcial (ARRAY['parcial'] na function de validacao)
    expect(statusAbatimentoAlcancavel('pago', 10, 100)).toBe('parcial');
  });

  it('mantem o status quando ja esta no alvo (banco aceita mesma transicao)', () => {
    expect(statusAbatimentoAlcancavel('pago', 100, 100)).toBe('pago');
    expect(statusAbatimentoAlcancavel('parcial', 50, 100)).toBe('parcial');
  });
});

describe('mensagemAbatimentoBloqueado', () => {
  it('explica o bloqueio de cada alvo', () => {
    expect(mensagemAbatimentoBloqueado('pago')).toContain('Aprove o pagamento');
    expect(mensagemAbatimentoBloqueado('parcial')).toContain('parcial');
  });
});
describe('creditoVencido (QA J8-28)', () => {
  it('validade anterior a hoje esta vencida', () => {
    expect(creditoVencido('2026-12-01', '2026-12-13')).toBe(true);
  });

  it('vence no fim do dia: a propria data ainda vale', () => {
    expect(creditoVencido('2026-12-13', '2026-12-13')).toBe(false);
  });

  it('validade futura continua valendo', () => {
    expect(creditoVencido('2027-01-31', '2026-12-13')).toBe(false);
  });

  it('sem validade nunca vence', () => {
    expect(creditoVencido(null, '2026-12-13')).toBe(false);
    expect(creditoVencido(undefined, '2026-12-13')).toBe(false);
  });

  it('compara so a data, mesmo com timestamp na coluna', () => {
    expect(creditoVencido('2026-12-13T23:59:59Z', '2026-12-13T08:00:00Z')).toBe(false);
    expect(creditoVencido('2026-12-12T23:59:59Z', '2026-12-13T00:00:00Z')).toBe(true);
  });
});

describe('separarCreditosPorValidade (QA J8-28)', () => {
  const hoje = '2026-12-13';

  it('separa sem apagar nada: total de entrada = total de saida', () => {
    const creditos = [
      { id: 'a', saldo: 100, data_validade: '2026-11-30' },
      { id: 'b', saldo: 200, data_validade: null },
      { id: 'c', saldo: 300, data_validade: '2027-02-01' },
      { id: 'd', saldo: 50, data_validade: '2026-12-13' },
    ];
    const { utilizaveis, vencidos } = separarCreditosPorValidade(creditos, hoje);
    expect(vencidos.map((c) => c.id)).toEqual(['a']);
    expect(utilizaveis.map((c) => c.id)).toEqual(['b', 'c', 'd']);
    expect(utilizaveis.length + vencidos.length).toBe(creditos.length);
  });

  it('lista vazia devolve os dois lados vazios', () => {
    expect(separarCreditosPorValidade([], hoje)).toEqual({ utilizaveis: [], vencidos: [] });
  });
});
