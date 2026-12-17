/**
 * De onde a solicitacao veio, e com que referencia externa.
 *
 * A edge `receive-os-sync` grava cinco colunas em `public.solicitacoes`
 * (supabase/functions/receive-os-sync/mapping.ts:200-228, migration
 * 20261213180000_compra_emitida_e_origem_solicitacao.sql):
 *   `origem_sistema`        promo_design | promo_champions | null (manual)
 *   `external_ref`          chave de idempotencia da origem
 *   `champions_pedido_id`   Champions orders.id
 *   `champions_item_id`     Champions order_items.id
 *   `produto_sku`           SKU do Promo Gifts V4, que sai em compra.emitida
 *                           como dados.itens[].sku
 *
 * Nenhuma das cinco aparecia em tela: o select de useSolicitacoes nao as trazia
 * e nada em `src/` as citava. O comprador via "Caneca 200 un" sem saber se a
 * demanda nasceu de uma O.S. fechada do Promo Design, de um pedido aprovado no
 * Champions ou de alguem digitando no sistema -- e sem o SKU que a compra vai
 * congelar no pedido.
 */

/** Valores que `receive-os-sync` grava em `origem_sistema`. */
export const ORIGENS: Record<string, string> = {
  promo_design: 'Promo Design · O.S. fechada',
  promo_champions: 'Promo Champions · pedido aprovado',
};

/** Rotulo curto para a etiqueta do card. */
export const ORIGENS_CURTAS: Record<string, string> = {
  promo_design: 'Promo Design',
  promo_champions: 'Promo Champions',
};

/** O que a tela mostra quando `origem_sistema` e nulo. */
export const ORIGEM_MANUAL = 'Manual';

export interface LinhaComOrigem {
  origem_sistema?: string | null;
  external_ref?: string | null;
  champions_pedido_id?: string | null;
  champions_item_id?: string | null;
  produto_sku?: string | null;
}

const texto = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const limpo = v.trim();
  return limpo === '' ? null : limpo;
};

/**
 * Nome por extenso da origem. Origem nula = solicitacao digitada aqui (ou
 * anterior a 13/12/2026, quando a coluna nasceu). Valor que a edge nao grava
 * aparece cru, para a tela nao esconder dado novo que chegou sem rotulo.
 */
export function rotuloDaOrigem(origem?: string | null): string {
  const codigo = texto(origem);
  if (!codigo) return ORIGEM_MANUAL;
  return ORIGENS[codigo] ?? codigo;
}

/** Mesma regra, versao curta para etiqueta. */
export function rotuloCurtoDaOrigem(origem?: string | null): string {
  const codigo = texto(origem);
  if (!codigo) return ORIGEM_MANUAL;
  return ORIGENS_CURTAS[codigo] ?? codigo;
}

/** `true` quando a demanda veio de outro sistema, nao foi digitada aqui. */
export function veioDeFora(origem?: string | null): boolean {
  return texto(origem) !== null;
}

export interface ReferenciaExterna {
  chave: string;
  rotulo: string;
  valor: string;
}

/**
 * Referencias da origem, so as preenchidas, na ordem em que o comprador
 * precisa: primeiro o SKU (e o que entra no pedido), depois os ids para
 * rastrear no sistema de origem.
 *
 * `external_ref` so aparece quando difere de `champions_item_id`: quando a
 * origem e o Champions os dois carregam o mesmo valor
 * (solicitacoes.champions_item_id, comentario da coluna em producao) e repetir
 * seria ruido.
 */
export function referenciasDaOrigem(linha: LinhaComOrigem | null | undefined): ReferenciaExterna[] {
  if (!linha) return [];
  const itemId = texto(linha.champions_item_id);
  const externo = texto(linha.external_ref);
  const candidatas: Array<{ chave: string; rotulo: string; valor: string | null }> = [
    { chave: 'produto_sku', rotulo: 'SKU no Promo Gifts', valor: texto(linha.produto_sku) },
    { chave: 'champions_pedido_id', rotulo: 'Pedido no Champions', valor: texto(linha.champions_pedido_id) },
    { chave: 'champions_item_id', rotulo: 'Item no Champions', valor: itemId },
    { chave: 'external_ref', rotulo: 'Referência na origem', valor: externo === itemId ? null : externo },
  ];
  return candidatas.filter((c): c is ReferenciaExterna => c.valor !== null);
}
