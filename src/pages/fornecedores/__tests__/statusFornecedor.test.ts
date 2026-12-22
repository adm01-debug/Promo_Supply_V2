import { describe, it, expect } from 'vitest';
import {
  ACAO_PARA_STATUS,
  avisoDeDesbloqueio,
  CLASSE_STATUS_FORNECEDOR,
  destinosDeStatus,
  ehStatusFornecedor,
  exigeConfirmacao,
  ROTULO_STATUS_FORNECEDOR,
  rotuloStatusFornecedor,
  STATUS_FILTRO_TODOS,
  STATUS_FORNECEDOR,
  statusParaConsulta,
} from '../statusFornecedor';

/**
 * CHECK em producao (snapshot `contexto`,
 * docs/contexto/supabase/tables/public/fornecedores.md):
 * fornecedores_status_check: status = ANY (ARRAY['ativo','inativo','bloqueado','pendente']).
 * A tela tratava status como binario: o menu so alternava ativo/inativo.
 */
const CHECK = ['ativo', 'inativo', 'bloqueado', 'pendente'];

describe('STATUS_FORNECEDOR', () => {
  it('é exatamente o CHECK da tabela', () => {
    expect([...STATUS_FORNECEDOR].sort()).toEqual([...CHECK].sort());
  });

  it('todo status tem rótulo, classe e ação de menu', () => {
    for (const s of STATUS_FORNECEDOR) {
      expect(ROTULO_STATUS_FORNECEDOR[s]).toBeTruthy();
      expect(CLASSE_STATUS_FORNECEDOR[s]).toBeTruthy();
      expect(ACAO_PARA_STATUS[s]).toBeTruthy();
    }
  });

  it('reconhece só os valores do CHECK', () => {
    for (const s of CHECK) expect(ehStatusFornecedor(s)).toBe(true);
    expect(ehStatusFornecedor('suspenso')).toBe(false);
    expect(ehStatusFornecedor(null)).toBe(false);
    expect(ehStatusFornecedor(STATUS_FILTRO_TODOS)).toBe(false);
  });
});

describe('rotuloStatusFornecedor', () => {
  it('traduz os 4 valores', () => {
    expect(rotuloStatusFornecedor('bloqueado')).toBe('Bloqueado');
    expect(rotuloStatusFornecedor('pendente')).toBe('Pendente');
  });

  it('sem status assume pendente e não engole valor desconhecido', () => {
    expect(rotuloStatusFornecedor(null)).toBe('Pendente');
    expect(rotuloStatusFornecedor('zzz')).toBe('zzz');
  });
});

describe('destinosDeStatus', () => {
  it('oferece os outros 3 status, nunca o atual', () => {
    for (const atual of STATUS_FORNECEDOR) {
      const destinos = destinosDeStatus(atual);
      expect(destinos).toHaveLength(3);
      expect(destinos).not.toContain(atual);
    }
  });

  it('inclui bloquear e marcar como pendente, que a tela não oferecia', () => {
    expect(destinosDeStatus('ativo')).toEqual(expect.arrayContaining(['bloqueado', 'pendente', 'inativo']));
  });
});

describe('exigeConfirmacao', () => {
  it('sair de bloqueado pede confirmação', () => {
    expect(exigeConfirmacao('bloqueado', 'ativo')).toBe(true);
    expect(exigeConfirmacao('bloqueado', 'inativo')).toBe(true);
    expect(exigeConfirmacao('bloqueado', 'pendente')).toBe(true);
  });

  it('bloquear e as demais trocas gravam direto', () => {
    expect(exigeConfirmacao('ativo', 'bloqueado')).toBe(false);
    expect(exigeConfirmacao('pendente', 'ativo')).toBe(false);
    expect(exigeConfirmacao('inativo', 'ativo')).toBe(false);
    expect(exigeConfirmacao(null, 'ativo')).toBe(false);
  });
});

describe('avisoDeDesbloqueio', () => {
  it('diz o nome e o que volta a acontecer', () => {
    const texto = avisoDeDesbloqueio('ACME LTDA', 'ativo');
    expect(texto).toContain('ACME LTDA');
    expect(texto).toContain('Ativo');
    expect(texto).toMatch(/cotações|RFx|ranking/);
  });
});

describe('statusParaConsulta', () => {
  it('"todos" não vira filtro no banco', () => {
    expect(statusParaConsulta(STATUS_FILTRO_TODOS)).toBeUndefined();
  });

  it('os demais vão como estão', () => {
    for (const s of STATUS_FORNECEDOR) expect(statusParaConsulta(s)).toBe(s);
  });
});
