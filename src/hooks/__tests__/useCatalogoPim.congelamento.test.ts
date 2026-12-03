/**
 * Cenario J10-17: OC emitida sem congelamento fiscal, em silencio.
 *
 * Dois furos que sobraram depois da etapa 169 (que so distinguiu "bridge fora
 * do ar" de "produto nao encontrado"):
 *
 * 1. `buscarProdutoPorIdEstrito` filtrava so por `pim_product_id` com
 *    `limit: 1`. A view do PIM tem uma linha por variante e o
 *    `supplier_reference` muda entre elas -- medido em producao
 *    (doufsxqlfjyuvxuezpln): 3366 dos 7994 produtos tem mais de uma variante e
 *    em TODOS eles a referencia difere. O documento congelava o codigo de uma
 *    variante qualquer.
 * 2. Produto achado no PIM nao garante dado fiscal: a view tem 122 linhas sem
 *    NCM e 252 sem IPI. Quem so verifica "achei o produto" emite a OC com
 *    `ncm`/`ipi_rate` nulos sem avisar ninguem.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buscarProdutoPorIdEstrito, camposFiscaisAusentes } from '../useCatalogoPim';

type Chamada = { nome: string; body: Record<string, unknown> };
let chamadas: Chamada[] = [];
let resposta: { data: unknown; error: unknown } = { data: null, error: null };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: async (nome: string, opts: { body: Record<string, unknown> }) => {
        chamadas.push({ nome, body: opts.body });
        return resposta;
      },
    },
  },
}));

const envelope = (data: unknown[]) => ({
  data,
  count: data.length,
  meta: { durationMs: 1, status: 200, recordCount: data.length },
});

const linha = (over: Record<string, unknown> = {}) => ({
  pim_product_id: 'prod-1',
  pim_variant_id: 'var-azul',
  sku: 'SKU-1',
  supplier_reference: 'REF-AZUL',
  ncm_code: '95059000',
  ipi_rate: 5,
  ...over,
});

describe('buscarProdutoPorIdEstrito — codigo no fornecedor e por variante', () => {
  beforeEach(() => {
    chamadas = [];
    resposta = { data: envelope([linha()]), error: null };
  });

  it('filtra tambem por pim_variant_id quando a solicitacao tem variante', async () => {
    await buscarProdutoPorIdEstrito('prod-1', 'var-azul');

    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].body).toMatchObject({
      table: 'v_compras_catalogo',
      filters: { pim_product_id: 'prod-1', pim_variant_id: 'var-azul' },
    });
  });

  it('sem variante na solicitacao, nao inventa filtro de variante', async () => {
    await buscarProdutoPorIdEstrito('prod-1');

    expect(chamadas[0].body.filters).toEqual({ pim_product_id: 'prod-1' });
  });

  it('variante vazia/nula nao entra como filtro', async () => {
    await buscarProdutoPorIdEstrito('prod-1', null);
    expect(chamadas[0].body.filters).toEqual({ pim_product_id: 'prod-1' });

    await buscarProdutoPorIdEstrito('prod-1', '');
    expect(chamadas[1].body.filters).toEqual({ pim_product_id: 'prod-1' });
  });

  it('variante que nao existe na view devolve null em vez de outra variante', async () => {
    resposta = { data: envelope([]), error: null };

    await expect(buscarProdutoPorIdEstrito('prod-1', 'var-inexistente')).resolves.toBeNull();
  });
});

describe('camposFiscaisAusentes — achar o produto nao e congelar', () => {
  it('produto completo nao tem campo ausente', () => {
    expect(camposFiscaisAusentes(linha())).toEqual([]);
  });

  it('IPI zero e aliquota valida, nao ausencia', () => {
    expect(camposFiscaisAusentes(linha({ ipi_rate: 0 }))).toEqual([]);
  });

  it('aponta NCM ausente (null e string vazia)', () => {
    expect(camposFiscaisAusentes(linha({ ncm_code: null }))).toEqual(['NCM']);
    expect(camposFiscaisAusentes(linha({ ncm_code: '' }))).toEqual(['NCM']);
  });

  it('aponta IPI ausente', () => {
    expect(camposFiscaisAusentes(linha({ ipi_rate: null }))).toEqual(['IPI']);
  });

  it('aponta codigo do fornecedor ausente', () => {
    expect(camposFiscaisAusentes(linha({ supplier_reference: null }))).toEqual([
      'codigo do fornecedor',
    ]);
  });

  it('lista todos os campos que faltam, na ordem do documento', () => {
    expect(
      camposFiscaisAusentes(linha({ ncm_code: null, ipi_rate: null, supplier_reference: null })),
    ).toEqual(['NCM', 'IPI', 'codigo do fornecedor']);
  });

  it('produto nulo falta tudo', () => {
    expect(camposFiscaisAusentes(null)).toEqual(['NCM', 'IPI', 'codigo do fornecedor']);
  });
});
