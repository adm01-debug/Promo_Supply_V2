import { describe, it, expect } from 'vitest';
import {
  adaptCotacoesFromDB,
  erroDoMotivoDeRecusa,
  motivoBloqueioRecusa,
  MOTIVO_RECUSA_MINIMO,
  podeReabrirCotacao,
  rotuloStatusCotacao,
  ROTULO_STATUS_COTACAO,
  separarCotacoesRejeitadas,
  STATUS_COTACAO_REJEITADA,
  type CotacaoAPI,
} from '../cotacaoHelpers';

/**
 * O CHECK de public.cotacoes aceita pendente | analisando | aprovada | rejeitada
 * | expirada, e validate_cotacao_status_transition admite
 * pendente/analisando -> rejeitada e rejeitada -> pendente. A tela so escrevia
 * 'aprovada': nao havia como recusar uma proposta.
 */

const CHECK = ['pendente', 'analisando', 'aprovada', 'rejeitada', 'expirada'];

const cot = (over: Partial<CotacaoAPI>): CotacaoAPI => ({
  id: 'c1',
  fornecedor: 'Fornecedor A',
  status: 'encontrado',
  valorUnitario: 10,
  quantidadeDisponivel: 1,
  prazoEntrega: 5,
  frete: 0,
  freteInfo: 'Incluso',
  condicaoPagamento: 'À vista',
  total: 10,
  ...over,
});

describe('rotuloStatusCotacao', () => {
  it('cobre todos os valores do CHECK', () => {
    for (const status of CHECK) {
      expect(ROTULO_STATUS_COTACAO[status]).toBeTruthy();
      expect(rotuloStatusCotacao(status)).toBe(ROTULO_STATUS_COTACAO[status]);
    }
  });

  it('sem status assume pendente e nao quebra com valor desconhecido', () => {
    expect(rotuloStatusCotacao(null)).toBe('Pendente');
    expect(rotuloStatusCotacao(undefined)).toBe('Pendente');
    expect(rotuloStatusCotacao('zzz')).toBe('zzz');
  });
});

describe('podeReabrirCotacao', () => {
  it('so a recusada reabre — e a unica saida que o trigger admite', () => {
    expect(podeReabrirCotacao(STATUS_COTACAO_REJEITADA)).toBe(true);
    for (const status of CHECK.filter((s) => s !== STATUS_COTACAO_REJEITADA)) {
      expect(podeReabrirCotacao(status)).toBe(false);
    }
    expect(podeReabrirCotacao(null)).toBe(false);
  });
});

describe('erroDoMotivoDeRecusa', () => {
  it('exige motivo e cobra tamanho minimo', () => {
    expect(erroDoMotivoDeRecusa('')).toContain('por que');
    expect(erroDoMotivoDeRecusa('   ')).toContain('por que');
    expect(erroDoMotivoDeRecusa('caro')).toContain(String(MOTIVO_RECUSA_MINIMO));
    expect(erroDoMotivoDeRecusa('Preço acima do orçamento')).toBeNull();
  });

  it('nao conta espaco em volta como motivo', () => {
    expect(erroDoMotivoDeRecusa(`  ${'x'.repeat(MOTIVO_RECUSA_MINIMO - 1)}  `)).not.toBeNull();
    expect(erroDoMotivoDeRecusa(`  ${'x'.repeat(MOTIVO_RECUSA_MINIMO)}  `)).toBeNull();
  });
});

describe('motivoBloqueioRecusa', () => {
  it('libera a pendente e a em analise', () => {
    expect(motivoBloqueioRecusa({ statusCotacao: 'pendente' })).toBeNull();
    expect(motivoBloqueioRecusa({ statusCotacao: 'analisando' })).toBeNull();
    expect(motivoBloqueioRecusa({})).toBeNull();
  });

  it('barra os estados de onde o trigger nao deixa sair', () => {
    expect(motivoBloqueioRecusa({ statusCotacao: 'aprovada' })).toContain('não admite recusar');
    expect(motivoBloqueioRecusa({ statusCotacao: 'expirada' })).toContain('não admite recusar');
    expect(motivoBloqueioRecusa({ statusCotacao: 'rejeitada' })).toContain('não admite recusar');
  });

  it('o congelamento do pedido vem antes da regra de status', () => {
    expect(motivoBloqueioRecusa({ statusCotacao: 'pendente' }, undefined, ['PED-1'])).toContain('PED-1');
    expect(motivoBloqueioRecusa({ statusCotacao: 'pendente', selecionada: true })).toContain('selecionada');
    expect(motivoBloqueioRecusa({ statusCotacao: 'pendente' }, 'em_andamento')).toContain('já virou pedido');
  });
});

describe('separarCotacoesRejeitadas', () => {
  it('tira a recusada da comparacao e guarda a parte', () => {
    const { ativas, rejeitadas } = separarCotacoesRejeitadas([
      cot({ id: 'a' }),
      cot({ id: 'b', rejeitada: true }),
      cot({ id: 'c' }),
    ]);
    expect(ativas.map((c) => c.id)).toEqual(['a', 'c']);
    expect(rejeitadas.map((c) => c.id)).toEqual(['b']);
  });

  it('sem recusada devolve tudo como ativa', () => {
    const { ativas, rejeitadas } = separarCotacoesRejeitadas([cot({ id: 'a' })]);
    expect(ativas).toHaveLength(1);
    expect(rejeitadas).toEqual([]);
  });
});

describe('adaptCotacoesFromDB', () => {
  it('marca rejeitada e traz o motivo gravado', () => {
    const [adaptada] = adaptCotacoesFromDB([
      {
        id: 'c1',
        numero: 'COT-1',
        status: 'rejeitada',
        justificativa_selecao: 'Preço acima do orçamento aprovado',
        valor_unitario: 10,
        quantidade: 1,
        valor_total: 10,
      },
    ] as unknown as Parameters<typeof adaptCotacoesFromDB>[0]);
    expect(adaptada.rejeitada).toBe(true);
    expect(adaptada.expirada).toBe(false);
    expect(adaptada.justificativa).toBe('Preço acima do orçamento aprovado');
  });

  it('pendente nao vira rejeitada', () => {
    const [adaptada] = adaptCotacoesFromDB([
      { id: 'c2', status: 'pendente', valor_unitario: 1, quantidade: 1, valor_total: 1 },
    ] as unknown as Parameters<typeof adaptCotacoesFromDB>[0]);
    expect(adaptada.rejeitada).toBe(false);
    expect(adaptada.justificativa).toBeUndefined();
  });
});
