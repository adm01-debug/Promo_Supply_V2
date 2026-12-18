import { describe, expect, it } from 'vitest';

import { lerCatalogoXbzNoPim, mapearProdutoPim, XBZ_PIM_LIMITE, XBZ_SUPPLIER_CODE, type XbzPimRow } from '../xbzCatalogoPim';

/** Linha real do PIM (formato medido em 02/12/2026), com valores plausíveis. */
const linha: XbzPimRow = {
  supplier_external_id: '23059',
  supplier_reference: '09182-CRE',
  sku: 'SKU-INTERNO',
  name: 'Caneta Metálica Premium',
  color_name: 'Creme',
  cost_price: 12.34,
  stock_quantity: 480,
  is_stockout: false,
  min_quantity: 50,
  min_order_quantity: 50,
  image_url: 'https://pim.example/img/09182.png',
  xbz_stock_reliability_text: 'Estoque confiável',
};

describe('mapearProdutoPim (etapa 166)', () => {
  it('o codigo do fornecedor e o teto de linhas sao os esperados', () => {
    expect(XBZ_SUPPLIER_CODE).toBe('XBZ');
    expect(XBZ_PIM_LIMITE).toBe(200);
  });

  it('mapeia a linha real do PIM para o produto da tela', () => {
    expect(mapearProdutoPim(linha)).toEqual({
      id: 23059,
      sku: '09182-CRE',
      nome: 'Caneta Metálica Premium',
      cor: 'Creme',
      preco: 12.34,
      quantidade: 480,
      vendaMinima: 50,
      multiplos: 50,
      disponivel: 'Estoque confiável',
      imagem: 'https://pim.example/img/09182.png',
      podeComprar: true,
    });
  });

  it('preco vem de cost_price (compras paga o fornecedor), nunca de sale_price', () => {
    const r = mapearProdutoPim({ ...linha, cost_price: 9.9, sale_price: 99.9 } as XbzPimRow & { sale_price: number });
    expect(r.preco).toBe(9.9);
  });

  it('sem supplier_external_id o item NAO pode ir ao carrinho', () => {
    // 105 das 14.056 linhas XBZ do PIM estao assim.
    const r = mapearProdutoPim({ ...linha, supplier_external_id: null });
    expect(r.id).toBe(0);
    expect(r.podeComprar).toBe(false);
  });

  it('external_id nao numerico tambem nao pode comprar (o carrinho espera inteiro)', () => {
    for (const ruim of ['ABC', '12A', '', '  ', '1.5', '-3']) {
      const r = mapearProdutoPim({ ...linha, supplier_external_id: ruim });
      expect(r.podeComprar, ruim).toBe(false);
      expect(r.id, ruim).toBe(0);
    }
  });

  it('sku cai para o sku interno e depois para travessao', () => {
    expect(mapearProdutoPim({ ...linha, supplier_reference: null }).sku).toBe('SKU-INTERNO');
    expect(mapearProdutoPim({ ...linha, supplier_reference: null, sku: null }).sku).toBe('—');
  });

  it('sem texto de confiabilidade, a disponibilidade sai do estoque e do is_stockout', () => {
    const base = { ...linha, xbz_stock_reliability_text: null };
    expect(mapearProdutoPim({ ...base, stock_quantity: 10, is_stockout: false }).disponivel).toBe('Disponível');
    expect(mapearProdutoPim({ ...base, stock_quantity: 0, is_stockout: false }).disponivel).toBe('Indisponível');
    expect(mapearProdutoPim({ ...base, stock_quantity: 500, is_stockout: true }).disponivel).toBe('Indisponível');
  });

  it('estoque ausente nao vira zero: fica nulo, porque desconhecido nao e esgotado', () => {
    const r = mapearProdutoPim({ ...linha, stock_quantity: null, xbz_stock_reliability_text: null });
    expect(r.quantidade).toBeNull();
    expect(r.disponivel).toBe('Disponível');
  });

  it('minimo invalido cai para 1, nunca para 0 (pedido de zero peca nao existe)', () => {
    for (const ruim of [0, -5, null, undefined, 'abc', 0.4]) {
      const r = mapearProdutoPim({ ...linha, min_order_quantity: ruim as never, min_quantity: ruim as never });
      expect(r.vendaMinima, String(ruim)).toBe(1);
      expect(r.multiplos, String(ruim)).toBe(1);
    }
  });

  it('min_order_quantity tem precedencia sobre min_quantity no minimo de venda', () => {
    const r = mapearProdutoPim({ ...linha, min_order_quantity: 100, min_quantity: 25 });
    expect(r.vendaMinima).toBe(100);
    // multiplo sai de min_quantity: o PIM nao expoe multiplo separado hoje
    expect(r.multiplos).toBe(25);
  });

  it('min_order_quantity ausente usa min_quantity', () => {
    // 3.351 das 14.056 linhas XBZ estao assim (14.056 - 10.705).
    const r = mapearProdutoPim({ ...linha, min_order_quantity: null, min_quantity: 30 });
    expect(r.vendaMinima).toBe(30);
  });

  it('preco e imagem ausentes ficam nulos, nao zero nem string vazia', () => {
    const r = mapearProdutoPim({ ...linha, cost_price: null, image_url: '  ' });
    expect(r.preco).toBeNull();
    expect(r.imagem).toBeNull();
  });

  it('numero vindo como texto com virgula e lido (o PIM devolve numeric como string)', () => {
    const r = mapearProdutoPim({ ...linha, cost_price: '12,34', stock_quantity: '480' });
    expect(r.preco).toBe(12.34);
    expect(r.quantidade).toBe(480);
  });
});

describe('lerCatalogoXbzNoPim (etapa 166)', () => {
  const linhaDe = (ref: string, ext: string, nome = 'Caneta') => ({
    ...linha, supplier_reference: ref, supplier_external_id: ext, name: nome,
  });

  it('filtra sempre por supplier_code = XBZ', async () => {
    const chamadas: Array<Record<string, unknown>> = [];
    await lerCatalogoXbzNoPim('', async (_t, o) => { chamadas.push(o.filters ?? {}); return []; });
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].supplier_code).toEqual({ operator: 'eq', value: 'XBZ' });
  });

  it('com termo, busca por nome E por codigo — duas leituras', async () => {
    const colunas: string[] = [];
    await lerCatalogoXbzNoPim('caneta', async (_t, o) => {
      const f = o.filters ?? {};
      colunas.push(...Object.keys(f).filter((k) => k !== 'supplier_code'));
      return [];
    });
    expect(colunas).toEqual(['name', 'supplier_reference']);
  });

  it('o termo vai como filtro estruturado ilike, com curinga escapado', async () => {
    const valores: unknown[] = [];
    await lerCatalogoXbzNoPim('cane%ta', async (_t, o) => {
      const f = (o.filters ?? {}) as Record<string, { operator?: string; value?: unknown }>;
      for (const k of ['name', 'supplier_reference']) if (f[k]) valores.push(f[k]);
      return [];
    });
    // `%` digitado pelo comprador tem de ser literal, nao curinga: sem o escape
    // o filtro virava `%cane%ta%` e trazia qualquer produto com "cane" e "ta".
    expect(valores).toEqual([
      { operator: 'ilike', value: '%cane\\%ta%' },
      { operator: 'ilike', value: '%cane\\%ta%' },
    ]);
  });

  it('deduplica o que as duas buscas trouxerem em comum', async () => {
    const r = await lerCatalogoXbzNoPim('caneta', async () => [linhaDe('09182-CRE', '23059')]);
    expect(r).toHaveLength(1);
    expect(r[0].sku).toBe('09182-CRE');
  });

  it('cores diferentes do mesmo produto NAO sao deduplicadas', async () => {
    const r = await lerCatalogoXbzNoPim('', async () => [
      { ...linhaDe('09182-CRE', '23059'), color_name: 'Creme' },
      { ...linhaDe('09182-PRE', '23059'), color_name: 'Preto' },
    ]);
    expect(r).toHaveLength(2);
  });

  it('respeita o teto de 200 produtos', async () => {
    const muitas = Array.from({ length: 200 }, (_, i) => linhaDe(`REF-${i}`, String(1000 + i)));
    const r = await lerCatalogoXbzNoPim('', async () => muitas);
    expect(r).toHaveLength(XBZ_PIM_LIMITE);
  });

  it('pagina enquanto a pagina vem cheia e para quando vem parcial', async () => {
    let chamada = 0;
    const r = await lerCatalogoXbzNoPim('', async () => {
      chamada += 1;
      // 1a pagina cheia (200) -> ja bate o teto da tela, nao pede a 2a
      return Array.from({ length: 200 }, (_, i) => linhaDe(`R${chamada}-${i}`, String(i + 1)));
    });
    expect(chamada).toBe(1);
    expect(r).toHaveLength(200);
  });
});
