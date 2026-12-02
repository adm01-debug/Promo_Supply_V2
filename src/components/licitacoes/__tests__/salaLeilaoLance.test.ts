import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import {
  validarLance,
  ordenarLancesRanking,
  melhorLancePorFornecedor,
} from '../ReverseAuctionRoom';

// Os helpers sao puros, mas moram no modulo da sala, que importa o hook de
// licitacoes e, por tabela, o client do Supabase. O teste nao usa o client.
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({}), removeChannel: () => undefined },
}));

const ANTES = new Date('2026-12-02T10:00:00Z');
const DEPOIS = new Date('2026-12-02T12:00:00Z');
const ENCERRAMENTO = '2026-12-02T11:00:00Z';

describe('validarLance — J11-16 fornecedor explicito', () => {
  it('sem fornecedor escolhido o lance e recusado', () => {
    const r = validarLance({ valor: 90, melhorLance: 100, fornecedorId: '', agora: ANTES });
    expect(r.ok).toBe(false);
    expect(r.motivo).toContain('Selecione o fornecedor');
  });

  it('com fornecedor escolhido e valor menor o lance passa', () => {
    expect(validarLance({ valor: 90, melhorLance: 100, fornecedorId: 'f1', agora: ANTES }))
      .toEqual({ ok: true });
  });
});

describe('validarLance — J11-19 encerramento', () => {
  it('depois do encerramento nenhum lance e aceito', () => {
    const r = validarLance({
      valor: 90, melhorLance: 100, fornecedorId: 'f1',
      dataEncerramento: ENCERRAMENTO, agora: DEPOIS,
    });
    expect(r.ok).toBe(false);
    expect(r.motivo).toContain('encerrado');
  });

  it('antes do encerramento o lance continua valido', () => {
    expect(validarLance({
      valor: 90, melhorLance: 100, fornecedorId: 'f1',
      dataEncerramento: ENCERRAMENTO, agora: ANTES,
    }).ok).toBe(true);
  });

  it('data de encerramento invalida nao bloqueia a sala', () => {
    expect(validarLance({
      valor: 90, melhorLance: 100, fornecedorId: 'f1',
      dataEncerramento: 'nao-e-data', agora: DEPOIS,
    }).ok).toBe(true);
  });
});

describe('validarLance — J11-27 valor > 0', () => {
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])('valor %s e recusado', (valor) => {
    const r = validarLance({ valor, melhorLance: 100, fornecedorId: 'f1', agora: ANTES });
    expect(r.ok).toBe(false);
  });

  it('o zero nao passa nem quando e menor que o melhor lance', () => {
    const r = validarLance({ valor: 0, melhorLance: 100, fornecedorId: 'f1', agora: ANTES });
    expect(r.motivo).toContain('maior que zero');
  });

  it('valor igual ou acima do melhor lance e recusado', () => {
    expect(validarLance({ valor: 100, melhorLance: 100, fornecedorId: 'f1', agora: ANTES }).ok).toBe(false);
    expect(validarLance({ valor: 101, melhorLance: 100, fornecedorId: 'f1', agora: ANTES }).ok).toBe(false);
  });

  it('sem referencia (melhorLance 0) o primeiro lance positivo abre a disputa', () => {
    expect(validarLance({ valor: 50, melhorLance: 0, fornecedorId: 'f1', agora: ANTES }).ok).toBe(true);
    expect(validarLance({ valor: 0, melhorLance: 0, fornecedorId: 'f1', agora: ANTES }).ok).toBe(false);
  });
});

describe('ordenarLancesRanking — J11-21 desempate', () => {
  const a = { id: 'a', fornecedor_id: 'f1', valor_lance: 100, created_at: '2026-12-02T10:00:00Z' };
  const b = { id: 'b', fornecedor_id: 'f2', valor_lance: 100, created_at: '2026-12-02T09:00:00Z' };
  const c = { id: 'c', fornecedor_id: 'f3', valor_lance: 100, created_at: '2026-12-02T09:00:00Z' };
  const d = { id: 'd', fornecedor_id: 'f4', valor_lance: 90, created_at: '2026-12-02T11:00:00Z' };

  it('empate em valor desempata por created_at e depois por id', () => {
    expect(ordenarLancesRanking([a, c, b, d]).map(l => l.id)).toEqual(['d', 'b', 'c', 'a']);
  });

  it('a mesma lista em qualquer ordem de entrada gera o mesmo ranking', () => {
    const esperado = ['d', 'b', 'c', 'a'];
    expect(ordenarLancesRanking([d, c, b, a]).map(l => l.id)).toEqual(esperado);
    expect(ordenarLancesRanking([c, a, d, b]).map(l => l.id)).toEqual(esperado);
    expect(ordenarLancesRanking([b, d, a, c]).map(l => l.id)).toEqual(esperado);
  });

  it('nao muta a lista recebida', () => {
    const entrada = [a, c, b, d];
    ordenarLancesRanking(entrada);
    expect(entrada.map(l => l.id)).toEqual(['a', 'c', 'b', 'd']);
  });
});

describe('melhorLancePorFornecedor — J11-21', () => {
  const lances = [
    { id: 'l3', fornecedor_id: 'f1', valor_lance: 95, created_at: '2026-12-02T10:30:00Z' },
    { id: 'l2', fornecedor_id: 'f2', valor_lance: 95, created_at: '2026-12-02T10:10:00Z' },
    { id: 'l1', fornecedor_id: 'f1', valor_lance: 99, created_at: '2026-12-02T10:00:00Z' },
  ];

  it('mantem so o menor lance de cada fornecedor', () => {
    expect(melhorLancePorFornecedor(lances).map(l => l.id)).toEqual(['l2', 'l3']);
  });

  it('empate entre fornecedores respeita o created_at, em qualquer ordem de chegada', () => {
    expect(melhorLancePorFornecedor([...lances].reverse()).map(l => l.id)).toEqual(['l2', 'l3']);
  });
});

describe('fiacao da sala na pagina — J11-16', () => {
  const pagina = readFileSync(
    join(__dirname, '..', '..', '..', 'pages', 'licitacoes', 'Licitacoes.tsx'),
    'utf8',
  );

  it('a pagina nao atribui mais o primeiro fornecedor da lista como padrao', () => {
    expect(pagina).not.toContain('fornecedores[0]');
    expect(pagina).not.toContain('userFornecedorId');
  });

  it('a pagina passa a lista de fornecedores com loading e erro para a sala', () => {
    expect(pagina).toContain('fornecedores={fornecedores}');
    expect(pagina).toContain('fornecedoresLoading={fornecedoresLoading}');
    expect(pagina).toContain('fornecedoresErro={!!fornecedoresError}');
  });
});
