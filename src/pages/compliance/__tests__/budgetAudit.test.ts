import { describe, it, expect } from 'vitest';
import {
  acaoOrcamento, identificacaoOrcamento, mudancasDeValor, numeroOuNulo,
  resumoAuditoriaOrcamento, type BudgetAuditRow,
} from '../budgetAudit';

/**
 * `new_data` copiado de uma linha real de producao (budget_audit_logs em
 * 06/12/2026): o trigger grava a linha inteira de department_budgets.
 */
const novoOrcamento: Record<string, unknown> = {
  id: 'bc1c4a8f-cc65-40a0-927a-905cf5940b0d', ano: 2026, mes: 1,
  centro_custo: 'OPE-01', departamento: 'Operacional',
  valor_total: 100000, valor_utilizado: 45000, valor_comprometido: 25000,
};

const linha = (p: Partial<BudgetAuditRow>): BudgetAuditRow => ({
  id: p.id ?? 'log-1',
  budget_id: p.budget_id ?? 'bc1c4a8f-cc65-40a0-927a-905cf5940b0d',
  user_id: p.user_id ?? null,
  action: p.action ?? 'INSERT',
  old_data: p.old_data ?? null,
  new_data: 'new_data' in p ? p.new_data ?? null : novoOrcamento,
  created_at: p.created_at ?? '2026-08-06T20:10:04.140Z',
});

describe('numeroOuNulo', () => {
  it('aceita numero e numeric serializado como string', () => {
    expect(numeroOuNulo(100000)).toBe(100000);
    expect(numeroOuNulo('100000.50')).toBe(100000.5);
  });
  it('nao transforma ausencia em zero', () => {
    expect(numeroOuNulo(null)).toBeNull();
    expect(numeroOuNulo(undefined)).toBeNull();
    expect(numeroOuNulo('teto')).toBeNull();
  });
});

describe('acaoOrcamento', () => {
  it('traduz as acoes do trigger', () => {
    expect(acaoOrcamento('INSERT')).toBe('criado');
    expect(acaoOrcamento('UPDATE')).toBe('alterado');
    expect(acaoOrcamento('DELETE')).toBe('removido');
  });
  it('acao fora do esperado nao e classificada como criacao', () => {
    expect(acaoOrcamento('TRUNCATE')).toBe('desconhecida');
    expect(acaoOrcamento(null)).toBe('desconhecida');
  });
});

describe('mudancasDeValor', () => {
  it('no INSERT mostra para onde foi, sem inventar o "de"', () => {
    const m = mudancasDeValor(linha({}));
    expect(m).toHaveLength(3);
    expect(m[0]).toEqual({ campo: 'valor_total', de: null, para: 100000, delta: null });
  });

  it('no UPDATE calcula o delta e ignora campo que nao mudou', () => {
    const m = mudancasDeValor(linha({
      action: 'UPDATE',
      old_data: novoOrcamento,
      new_data: { ...novoOrcamento, valor_total: 150000 },
    }));
    expect(m).toEqual([{ campo: 'valor_total', de: 100000, para: 150000, delta: 50000 }]);
  });

  it('UPDATE sem mudar valor nao gera linha de mudanca', () => {
    const m = mudancasDeValor(linha({ action: 'UPDATE', old_data: novoOrcamento, new_data: novoOrcamento }));
    expect(m).toEqual([]);
  });

  it('no DELETE mostra o que havia', () => {
    const m = mudancasDeValor(linha({ action: 'DELETE', old_data: novoOrcamento, new_data: null }));
    expect(m[0]).toEqual({ campo: 'valor_total', de: 100000, para: null, delta: null });
  });
});

describe('identificacaoOrcamento', () => {
  it('usa centro de custo e periodo mensal', () => {
    expect(identificacaoOrcamento(linha({}))).toBe('OPE-01 · 01/2026');
  });
  it('orcamento sem mes e anual', () => {
    expect(identificacaoOrcamento(linha({ new_data: { ...novoOrcamento, mes: null } })))
      .toBe('OPE-01 · 2026 (anual)');
  });
  it('no DELETE le o old_data', () => {
    expect(identificacaoOrcamento(linha({ action: 'DELETE', old_data: novoOrcamento, new_data: null })))
      .toBe('OPE-01 · 01/2026');
  });
  it('sem dado nenhum cai no id, nunca em texto inventado', () => {
    expect(identificacaoOrcamento(linha({ new_data: {}, old_data: null })))
      .toBe('bc1c4a8f-cc65-40a0-927a-905cf5940b0d');
  });
});

describe('resumoAuditoriaOrcamento', () => {
  it('soma aumento e reducao de teto apenas das alteracoes', () => {
    const r = resumoAuditoriaOrcamento([
      linha({ id: 'a' }),
      linha({ id: 'b', action: 'UPDATE', old_data: novoOrcamento, new_data: { ...novoOrcamento, valor_total: 150000 }, created_at: '2026-09-01T10:00:00.000Z' }),
      linha({ id: 'c', action: 'UPDATE', old_data: novoOrcamento, new_data: { ...novoOrcamento, valor_total: 70000 } }),
      linha({ id: 'd', action: 'DELETE', old_data: novoOrcamento, new_data: null }),
    ]);
    expect(r).toMatchObject({
      total: 4, criados: 1, alterados: 2, removidos: 1,
      aumentoDeTeto: 50000, reducaoDeTeto: 30000,
      ultimo: '2026-09-01T10:00:00.000Z',
    });
  });

  it('trilha vazia nao tem ultima alteracao', () => {
    expect(resumoAuditoriaOrcamento([])).toMatchObject({ total: 0, aumentoDeTeto: 0, ultimo: null });
  });
});
