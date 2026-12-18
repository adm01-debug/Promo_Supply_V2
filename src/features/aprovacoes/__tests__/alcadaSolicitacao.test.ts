import { describe, it, expect } from 'vitest';
import {
  ALCADA_SOLICITACAO_DD135,
  calcularEscalonamentoAlcada,
  decidirAlcadaSolicitacao,
  ehPedidoRepetidoComPrecoEstavel,
  rotuloInformativoAlcada,
  type EntradaAlcadaSolicitacao,
} from '../alcadaSolicitacao';

// DD-135 (decisao do dono, 08/12/2026): alcada da solicitacao de compra.
// Cada faixa e cada borda de valor sao cobradas aqui.

const base = (valorTotal: number, extra: Partial<EntradaAlcadaSolicitacao> = {}): EntradaAlcadaSolicitacao => ({
  valorTotal,
  fornecedorHomologado: true,
  ...extra,
});

const pedido = (precoUnitario: number, itemId = 'item-1', fornecedorId = 'forn-1') => ({
  itemId,
  fornecedorId,
  precoUnitario,
});

describe('alcada da solicitacao - faixas por valor', () => {
  it('R$ 2.500,00 (borda) aprova sozinha, registra e avisa o Coordenador', () => {
    expect(decidirAlcadaSolicitacao(base(2500))).toEqual({
      modo: 'auto_aprovada',
      motivo: 'ate_limite_auto_aprovacao',
      registrar: true,
      avisarCoordenador: true,
    });
  });

  it('valor pequeno (R$ 0,01) tambem aprova sozinho', () => {
    expect(decidirAlcadaSolicitacao(base(0.01)).modo).toBe('auto_aprovada');
  });

  it('R$ 2.500,01 passa para Assistente + Coordenador (ate R$ 5.000), que sobe ao diretor em 4 h', () => {
    expect(decidirAlcadaSolicitacao(base(2500.01))).toEqual({
      modo: 'aprovacao',
      motivo: 'faixa_assistente_e_coordenador',
      aprovadores: ['assistente', 'coordenador_compras'],
      escalonamento: { paraPapel: 'diretor', aposHoras: 4 },
      cotacoesMinimas: 0,
      cotacoesFaltantes: 0,
    });
  });

  it('R$ 5.000,00 (borda) ainda e Assistente + Coordenador', () => {
    expect(decidirAlcadaSolicitacao(base(5000))).toMatchObject({
      motivo: 'faixa_assistente_e_coordenador',
      aprovadores: ['assistente', 'coordenador_compras'],
    });
  });

  it('R$ 5.000,01 passa a ser so do Coordenador (assistente nao atua mais acima disto)', () => {
    expect(decidirAlcadaSolicitacao(base(5000.01))).toEqual({
      modo: 'aprovacao',
      motivo: 'faixa_coordenador',
      aprovadores: ['coordenador_compras'],
      escalonamento: { paraPapel: 'diretor', aposHoras: 4 },
      cotacoesMinimas: 0,
      cotacoesFaltantes: 0,
    });
  });

  it('R$ 10.000,00 (borda) ainda e so do Coordenador', () => {
    const d = decidirAlcadaSolicitacao(base(10000));
    expect(d).toMatchObject({ modo: 'aprovacao', motivo: 'faixa_coordenador', aprovadores: ['coordenador_compras'] });
  });

  it('R$ 10.000,01 exige Coordenador + diretor; diretor e o teto, nao sobe mais', () => {
    expect(decidirAlcadaSolicitacao(base(10000.01))).toEqual({
      modo: 'aprovacao',
      motivo: 'faixa_coordenador_e_diretor',
      aprovadores: ['coordenador_compras', 'diretor'],
      escalonamento: null,
      cotacoesMinimas: 0,
      cotacoesFaltantes: 0,
    });
  });

  it('R$ 50.000,00 (borda) ainda nao exige cotacoes', () => {
    expect(decidirAlcadaSolicitacao(base(50000))).toMatchObject({
      motivo: 'faixa_coordenador_e_diretor',
      cotacoesMinimas: 0,
      cotacoesFaltantes: 0,
    });
  });

  it('R$ 50.000,01 exige Coordenador + diretor e no minimo 3 cotacoes anexadas', () => {
    expect(decidirAlcadaSolicitacao(base(50000.01, { cotacoesAnexadas: 3 }))).toEqual({
      modo: 'aprovacao',
      motivo: 'acima_do_limite_do_diretor',
      aprovadores: ['coordenador_compras', 'diretor'],
      escalonamento: null,
      cotacoesMinimas: 3,
      cotacoesFaltantes: 0,
    });
  });

  it.each([
    [undefined, 3],
    [0, 3],
    [1, 2],
    [2, 1],
    [3, 0],
    [7, 0],
  ])('acima de R$ 50.000 com %s cotacao(oes) anexada(s) faltam %i', (anexadas, faltam) => {
    const d = decidirAlcadaSolicitacao(base(120000, { cotacoesAnexadas: anexadas }));
    expect(d).toMatchObject({ modo: 'aprovacao', cotacoesFaltantes: faltam });
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('valor %s e invalido e nao decide', (valor) => {
    expect(decidirAlcadaSolicitacao(base(valor))).toEqual({ modo: 'valor_invalido' });
  });

  it('nao erra por ponto flutuante nas bordas em centavos (0,1 + 0,2 e 2500 - 0,01 + 0,01)', () => {
    expect(decidirAlcadaSolicitacao(base(2499.99 + 0.01)).modo).toBe('auto_aprovada');
    expect(decidirAlcadaSolicitacao(base(2500.0000001)).modo).toBe('auto_aprovada');
    expect(decidirAlcadaSolicitacao(base(0.1 + 0.2)).modo).toBe('auto_aprovada');
  });
});

describe('alcada da solicitacao - compra de evento', () => {
  it('evento de R$ 10.000,00 (borda) aprova sozinho, com aviso', () => {
    expect(decidirAlcadaSolicitacao(base(10000, { evento: true }))).toEqual({
      modo: 'auto_aprovada',
      motivo: 'evento_ate_limite',
      registrar: true,
      avisarCoordenador: true,
    });
  });

  it('evento de R$ 10.000,01 volta para a faixa por valor (Coordenador + diretor)', () => {
    expect(decidirAlcadaSolicitacao(base(10000.01, { evento: true }))).toMatchObject({
      modo: 'aprovacao',
      motivo: 'faixa_coordenador_e_diretor',
    });
  });

  it('evento de R$ 2.500,01 aprova sozinho (sem evento iria ao Coordenador)', () => {
    expect(decidirAlcadaSolicitacao(base(2500.01, { evento: true })).modo).toBe('auto_aprovada');
    expect(decidirAlcadaSolicitacao(base(2500.01, { evento: false })).modo).toBe('aprovacao');
  });

  it('ate R$ 2.500 o motivo continua sendo o limite geral, mesmo sendo evento', () => {
    expect(decidirAlcadaSolicitacao(base(2000, { evento: true }))).toMatchObject({
      motivo: 'ate_limite_auto_aprovacao',
    });
  });
});

describe('alcada da solicitacao - pedido repetido', () => {
  it('variacao de 4,99% sobre a ultima compra aprova sozinho, sem aviso', () => {
    const d = decidirAlcadaSolicitacao(
      base(8000, { pedido: pedido(104.99), ultimaCompra: pedido(100) }),
    );
    expect(d).toEqual({
      modo: 'auto_aprovada',
      motivo: 'pedido_repetido_preco_estavel',
      registrar: true,
      avisarCoordenador: false,
    });
  });

  it('variacao de exatamente 5% NAO aprova sozinho', () => {
    const d = decidirAlcadaSolicitacao(base(8000, { pedido: pedido(105), ultimaCompra: pedido(100) }));
    expect(d).toMatchObject({ modo: 'aprovacao', motivo: 'faixa_coordenador' });
  });

  it('queda de 4,99% tambem conta; queda de 5% nao', () => {
    expect(ehPedidoRepetidoComPrecoEstavel(pedido(95.01), pedido(100))).toBe(true);
    expect(ehPedidoRepetidoComPrecoEstavel(pedido(95), pedido(100))).toBe(false);
  });

  it('preco igual ao da ultima compra conta como repetido', () => {
    expect(ehPedidoRepetidoComPrecoEstavel(pedido(37.5), pedido(37.5))).toBe(true);
  });

  it('item ou fornecedor diferente da ultima compra nao e pedido repetido', () => {
    expect(ehPedidoRepetidoComPrecoEstavel(pedido(100, 'item-2'), pedido(100))).toBe(false);
    expect(ehPedidoRepetidoComPrecoEstavel(pedido(100, 'item-1', 'forn-2'), pedido(100))).toBe(false);
  });

  it('sem ultima compra, sem pedido ou com preco invalido nao e repetido', () => {
    expect(ehPedidoRepetidoComPrecoEstavel(pedido(100), null)).toBe(false);
    expect(ehPedidoRepetidoComPrecoEstavel(undefined, pedido(100))).toBe(false);
    expect(ehPedidoRepetidoComPrecoEstavel(pedido(100), pedido(0))).toBe(false);
    expect(ehPedidoRepetidoComPrecoEstavel(pedido(Number.NaN), pedido(100))).toBe(false);
  });

  it('pedido repetido de valor alto tambem aprova sozinho (DD-135 nao limita o valor)', () => {
    const d = decidirAlcadaSolicitacao(base(80000, { pedido: pedido(100), ultimaCompra: pedido(101) }));
    expect(d).toMatchObject({ modo: 'auto_aprovada', motivo: 'pedido_repetido_preco_estavel' });
  });
});

describe('alcada da solicitacao - fornecedor nao homologado (DD-43)', () => {
  it('nao decide aqui: encaminha para a regra existente, mesmo em valor baixo', () => {
    expect(decidirAlcadaSolicitacao(base(100, { fornecedorHomologado: false }))).toEqual({
      modo: 'regra_dd43_fornecedor_nao_homologado',
    });
  });

  it('nao auto-aprova por evento nem por pedido repetido', () => {
    const naoHomologado = { fornecedorHomologado: false };
    expect(decidirAlcadaSolicitacao(base(5000, { ...naoHomologado, evento: true })).modo).toBe(
      'regra_dd43_fornecedor_nao_homologado',
    );
    expect(
      decidirAlcadaSolicitacao(base(5000, { ...naoHomologado, pedido: pedido(100), ultimaCompra: pedido(100) })).modo,
    ).toBe('regra_dd43_fornecedor_nao_homologado');
  });

  it('valor invalido ainda e reportado como invalido antes da DD-43', () => {
    expect(decidirAlcadaSolicitacao(base(0, { fornecedorHomologado: false }))).toEqual({ modo: 'valor_invalido' });
  });
});

describe('alcada da solicitacao - para quem sobe e quando', () => {
  const abertaEm = new Date('2026-12-08T10:00:00.000Z');
  const horas = (h: number) => new Date(abertaEm.getTime() + h * 3_600_000);
  const coordenador = decidirAlcadaSolicitacao(base(5000));
  const diretor = decidirAlcadaSolicitacao(base(30000));

  it('faixa do Coordenador: 3 h 59 min ainda nao sobe; 4 h exatas sobe ao diretor', () => {
    const antes = calcularEscalonamentoAlcada(coordenador, abertaEm, new Date(horas(4).getTime() - 60_000));
    expect(antes).toEqual({ escalar: false, paraPapel: 'diretor', venceEm: horas(4) });
    expect(calcularEscalonamentoAlcada(coordenador, abertaEm, horas(4))).toEqual({
      escalar: true,
      paraPapel: 'diretor',
      venceEm: horas(4),
    });
  });

  it('faixa Coordenador + diretor nao escala por prazo (diretor e o teto)', () => {
    expect(calcularEscalonamentoAlcada(diretor, abertaEm, horas(100))).toEqual({
      escalar: false,
      paraPapel: null,
      venceEm: null,
    });
  });

  it('fluxo ja respondido nunca sobe, mesmo vencido o prazo', () => {
    expect(calcularEscalonamentoAlcada(coordenador, abertaEm, horas(30), true).escalar).toBe(false);
  });

  it('auto-aprovada, acima de R$ 50.000, valor invalido e DD-43 nao sobem por prazo', () => {
    const semPrazo = [
      decidirAlcadaSolicitacao(base(1000)),
      decidirAlcadaSolicitacao(base(90000, { cotacoesAnexadas: 3 })),
      decidirAlcadaSolicitacao(base(-5)),
      decidirAlcadaSolicitacao(base(5000, { fornecedorHomologado: false })),
    ];
    for (const d of semPrazo) {
      expect(calcularEscalonamentoAlcada(d, abertaEm, horas(100))).toEqual({
        escalar: false,
        paraPapel: null,
        venceEm: null,
      });
    }
  });
});

describe('alcada da solicitacao - valores moram num lugar so', () => {
  it('os parametros da DD-135 batem com a decisao do dono', () => {
    expect(ALCADA_SOLICITACAO_DD135).toEqual({
      limiteAutoAprovacao: 2500,
      limiteAssistente: 5000,
      limiteCoordenador: 10000,
      limiteDiretor: 50000,
      limiteEventoAutoAprovacao: 10000,
      variacaoMaximaPedidoRepetidoPercentual: 5,
      horasAteSubirAoDiretor: 4,
      cotacoesMinimasAcimaDoLimiteDiretor: 3,
    });
  });
});

describe('rotuloInformativoAlcada', () => {
  it('valor invalido', () => {
    expect(rotuloInformativoAlcada(decidirAlcadaSolicitacao(base(0)))).toBe('Alçada DD-135: valor inválido');
  });

  it('fornecedor nao homologado (DD-43)', () => {
    const decisao = decidirAlcadaSolicitacao(base(100, { fornecedorHomologado: false }));
    expect(rotuloInformativoAlcada(decisao)).toBe('Alçada DD-135: fornecedor não homologado (regra DD-43)');
  });

  it('auto-aprovavel ate o limite', () => {
    const decisao = decidirAlcadaSolicitacao(base(ALCADA_SOLICITACAO_DD135.limiteAutoAprovacao));
    expect(rotuloInformativoAlcada(decisao)).toBe('Alçada DD-135: auto-aprovável');
  });

  it('faixa do coordenador, sem cotacoes faltando (nao exige)', () => {
    const decisao = decidirAlcadaSolicitacao(base(ALCADA_SOLICITACAO_DD135.limiteCoordenador));
    expect(rotuloInformativoAlcada(decisao)).toBe('Alçada DD-135: Coordenador de Compras');
  });

  it('faixa coordenador + diretor', () => {
    const decisao = decidirAlcadaSolicitacao(base(ALCADA_SOLICITACAO_DD135.limiteDiretor));
    expect(rotuloInformativoAlcada(decisao)).toBe('Alçada DD-135: Coordenador de Compras + Diretor');
  });

  it('acima do limite do diretor, sem nenhuma cotacao anexada: acusa as 3 faltando', () => {
    const decisao = decidirAlcadaSolicitacao(base(ALCADA_SOLICITACAO_DD135.limiteDiretor + 1, { cotacoesAnexadas: 0 }));
    expect(rotuloInformativoAlcada(decisao)).toBe('Alçada DD-135: Coordenador de Compras + Diretor · faltam 3 cotação(ões)');
  });

  it('acima do limite do diretor, com as 3 cotacoes anexadas: nao acusa falta', () => {
    const decisao = decidirAlcadaSolicitacao(base(ALCADA_SOLICITACAO_DD135.limiteDiretor + 1, { cotacoesAnexadas: 3 }));
    expect(rotuloInformativoAlcada(decisao)).toBe('Alçada DD-135: Coordenador de Compras + Diretor');
  });
});
