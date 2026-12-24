import { describe, expect, it } from 'vitest';
import {
  agruparPropostas, chaveDaProposta, normalizarChave, resumoDoGrupo, totalDaProposta,
  validarNovaProposta, type PropostaParaRanking,
} from '../cotacaoComercial';

const comercial = (over: Partial<PropostaParaRanking> = {}): PropostaParaRanking => ({
  id: 'c1', fornecedor: 'Fornecedor A', tipo: 'comercial', descricao_item: 'Caneca 500ml',
  valor_total: 100, prazo_entrega: 10, ...over,
});

const gravacao = (over: Partial<PropostaParaRanking> = {}): PropostaParaRanking => ({
  id: 'g1', fornecedor: 'Gravadora X', tipo: 'servico_gravacao', tecnica: 'Laser',
  valor_total: 50, prazo_entrega: 5, ...over,
});

describe('validarNovaProposta', () => {
  const base = {
    tipo: 'comercial' as const, descricao_item: 'Caneca 500ml', tecnica: '', fornecedor_id: 'f1',
    quantidade: 10, valor_unitario: 12.5, valor_frete: 0, prazo_entrega: 7,
  };

  it('aceita comercial completo', () => {
    expect(validarNovaProposta(base)).toEqual({ ok: true });
  });

  it('exige descricao no comercial', () => {
    expect(validarNovaProposta({ ...base, descricao_item: '   ' }).ok).toBe(false);
  });

  it('exige tecnica na gravacao e nao exige descricao', () => {
    expect(validarNovaProposta({ ...base, tipo: 'servico_gravacao', descricao_item: '' }).ok).toBe(false);
    expect(validarNovaProposta({ ...base, tipo: 'servico_gravacao', tecnica: 'Laser', descricao_item: '' }))
      .toEqual({ ok: true });
  });

  it('recusa tipo de solicitacao de material e numeros invalidos', () => {
    expect(validarNovaProposta({ ...base, tipo: 'material' as never }).ok).toBe(false);
    expect(validarNovaProposta({ ...base, valor_unitario: 0 }).ok).toBe(false);
    expect(validarNovaProposta({ ...base, prazo_entrega: 0 }).ok).toBe(false);
    expect(validarNovaProposta({ ...base, valor_frete: -1 }).ok).toBe(false);
    expect(validarNovaProposta({ ...base, fornecedor_id: '' }).ok).toBe(false);
  });
});

describe('totalDaProposta', () => {
  it('multiplica pelo numero de pecas e soma o frete', () => {
    expect(totalDaProposta({ quantidade: 10, valor_unitario: 12.5, valor_frete: 30 })).toBe(155);
  });

  it('arredonda centavos sem sobra de float', () => {
    expect(totalDaProposta({ quantidade: 3, valor_unitario: 0.1, valor_frete: 0 })).toBe(0.3);
  });
});

describe('chaveDaProposta', () => {
  it('agrupa comercial pelo produto e gravacao pela tecnica', () => {
    expect(chaveDaProposta(comercial({ descricao_item: '  Caneca   500ML ' }))).toBe('caneca 500ml');
    expect(chaveDaProposta(gravacao({ tecnica: 'UV  Digital' }))).toBe('uv digital');
  });

  it('ignora material e item sem chave', () => {
    expect(chaveDaProposta(comercial({ tipo: 'material' }))).toBeNull();
    expect(chaveDaProposta(comercial({ descricao_item: '' }))).toBeNull();
    expect(chaveDaProposta(gravacao({ tecnica: '  ' }))).toBeNull();
  });

  it('normaliza caixa e espacos', () => {
    expect(normalizarChave('  Hot   Stamping ')).toBe('hot stamping');
  });
});

describe('agruparPropostas', () => {
  it('devolve os dois rankings por item, como o criterio do RB-040 pede', () => {
    const grupos = agruparPropostas([
      comercial({ id: 'a', fornecedor: 'Caro e rapido', valor_total: 200, prazo_entrega: 3 }),
      comercial({ id: 'b', fornecedor: 'Barato e lento', valor_total: 100, prazo_entrega: 20 }),
      comercial({ id: 'c', fornecedor: 'Meio', valor_total: 150, prazo_entrega: 10 }),
    ]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].maisBarato?.fornecedor).toBe('Barato e lento');
    expect(grupos[0].maisRapido?.fornecedor).toBe('Caro e rapido');
    expect(grupos[0].propostas.map(p => p.id)).toEqual(['b', 'c', 'a']);
  });

  it('separa comercial de gravacao e agrupa gravacao por tecnica', () => {
    const grupos = agruparPropostas([
      comercial(),
      gravacao({ id: 'g1', tecnica: 'Laser' }),
      gravacao({ id: 'g2', tecnica: 'laser', valor_total: 40 }),
      gravacao({ id: 'g3', tecnica: 'Bordado' }),
    ]);
    const porRotulo = Object.fromEntries(grupos.map(g => [g.chave, g]));
    expect(porRotulo['laser'].propostas).toHaveLength(2);
    expect(porRotulo['laser'].maisBarato?.id).toBe('g2');
    expect(porRotulo['caneca 500ml'].tipo).toBe('comercial');
    expect(porRotulo['bordado'].tipo).toBe('servico_gravacao');
  });

  it('descarta proposta sem preco e material de solicitacao', () => {
    const grupos = agruparPropostas([
      comercial({ id: 'zero', valor_total: 0 }),
      comercial({ id: 'nan', valor_total: Number.NaN }),
      comercial({ id: 'material', tipo: 'material' }),
      comercial({ id: 'ok' }),
    ]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].propostas.map(p => p.id)).toEqual(['ok']);
  });

  it('sem prazo informado fica fora do ranking de rapidez, mas nao do de preco', () => {
    const grupos = agruparPropostas([
      comercial({ id: 'sem-prazo', valor_total: 90, prazo_entrega: 0 }),
      comercial({ id: 'com-prazo', valor_total: 120, prazo_entrega: 8 }),
    ]);
    expect(grupos[0].maisBarato?.id).toBe('sem-prazo');
    expect(grupos[0].maisRapido?.id).toBe('com-prazo');
  });

  it('resumo traz quantidade, menor e media', () => {
    const [grupo] = agruparPropostas([
      comercial({ id: 'a', valor_total: 100 }),
      comercial({ id: 'b', valor_total: 200 }),
    ]);
    expect(resumoDoGrupo(grupo)).toEqual({ propostas: 2, menor: 100, medio: 150 });
  });
});
