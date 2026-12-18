export interface PendingOrder {
  id: string;
  numero: string;
  fornecedor_nome: string;
  data_previsao: string | null;
  valor_total: number;
  status: string;
  /** Observacoes atuais do pedido: o recebimento acrescenta em vez de substituir. */
  observacoes?: string | null;
  itens: OrderItem[];
}

export interface OrderItem {
  id: string;
  descricao: string;
  quantidade: number;
  quantidade_recebida: number | null;
  unidade: string | null;
  valor_unitario: number;
  /** Produto do cadastro ligado ao item: sem ele o recebimento nao tem onde somar estoque. */
  produto_id?: string | null;
  pim_product_id?: string | null;
  pim_variant_id?: string | null;
  codigo_fornecedor?: string | null;
  ncm?: string | null;
  ipi_rate?: number | null;
}

export interface ReceivingEntry {
  pedido_id: string;
  pedido_numero: string;
  /**
   * `quantidade_base` e a quantidade que estava no banco quando o formulario abriu:
   * o UPDATE compara contra ela (compare-and-set) para nao sobrescrever a conferencia
   * de outro recebedor. Entradas gravadas antes desta versao nao tem o campo
   * (`undefined`) e seguem sem comparacao, para nao travar a fila ja no localStorage.
   */
  items: { item_id: string; quantidade_recebida: number; observacao: string; quantidade_base?: number | null }[];
  observacao_geral: string;
  timestamp: string;
  synced: boolean;
  /**
   * CD escolhido para dar entrada no estoque. `null`/ausente = o conferente nao
   * quis lancar (ou a tela ainda nao tinha essa escolha, em entradas antigas da
   * fila). O sync so lanca a entrada quando este campo vem preenchido.
   */
  localizacao_estoque?: string | null;
  /** Produto escolhido na tela para item que ainda nao tinha vinculo no pedido. */
  produto_por_item?: Record<string, string>;
  /**
   * Motivo pelo qual esta entrada nao pode mais sincronizar sozinha: conflito com
   * outra conferencia, pedido nao encontrado (cancelado/excluido) ou transicao de
   * status recusada. Nos tres casos a base nunca volta a casar, entao "tente
   * sincronizar de novo" seria promessa falsa e a entrada ficaria na fila para
   * sempre. Ela continua guardada, visivel e com o motivo, para o conferente
   * refazer a conferencia na tela e descartar -- nunca e apagada sozinha, porque
   * conferencia e dado de recebimento, nao cache.
   */
  bloqueada?: { motivo: string; em: string };
}

/**
 * A falha impede a sincronizacao desta entrada para sempre (true) ou pode ser
 * transitoria, valendo nova tentativa (false)?
 *
 * Rede, timeout e indisponibilidade passam; conflito de conferencia, pedido
 * ausente e transicao recusada nao, porque dependem de um estado do banco que a
 * fila nao muda por tentar de novo.
 */
export function falhaDefinitiva(mensagem: string): boolean {
  const m = mensagem.toLowerCase();
  return (
    m.includes('mudou no banco') ||
    m.includes('nenhuma linha atualizada') ||
    m.includes('nao encontrado para gravar') ||
    m.includes('transicao de status invalida')
  );
}

/** Quantas entradas ainda tentam sincronizar e quantas travaram de vez. */
export function resumoDaFila(entries: ReceivingEntry[]): { pendentes: number; bloqueadas: number } {
  const naoSincronizadas = entries.filter((e) => !e.synced);
  return {
    pendentes: naoSincronizadas.filter((e) => !e.bloqueada).length,
    bloqueadas: naoSincronizadas.filter((e) => Boolean(e.bloqueada)).length,
  };
}

export const OFFLINE_STORAGE_KEY = "offline-receiving-entries";

export function getOfflineEntries(): ReceivingEntry[] {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveOfflineEntries(entries: ReceivingEntry[]) {
  try {
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Cota estourada: a conferencia nao pode ser perdida por causa do historico.
    // Grava so o que ainda falta sincronizar (mais novo primeiro) e tenta de novo.
    const essenciais = limparSincronizadas(entries);
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(essenciais));
  }
}

export const ORDERS_CACHE_KEY = "offline-orders-cache";

/**
 * Teto da fila offline. Sem teto o array so cresce: nada removia as entradas ja
 * sincronizadas e `saveOfflineEntries` reescrevia a lista inteira a cada sync, ate
 * estourar a cota do localStorage e derrubar a gravacao da conferencia (o
 * `localStorage.setItem` lanca QuotaExceededError, que nao era tratado).
 */
export const MAX_ENTRIES_FILA = 200;

/** Remove da fila o que ja entrou no banco; entrada bloqueada fica para o conferente ver. */
export function limparSincronizadas(entries: ReceivingEntry[]): ReceivingEntry[] {
  const restantes = entries.filter((e) => !e.synced);
  return restantes.length > MAX_ENTRIES_FILA
    ? restantes.slice(restantes.length - MAX_ENTRIES_FILA)
    : restantes;
}

export interface CachedOrdersInfo {
  orders: PendingOrder[];
  savedAt: string | null;
}

/**
 * Cache dos pedidos para uso offline. Guarda quando foi gravado: o conferente
 * recebia os dados do dia anterior sem nenhuma indicacao de idade (o aviso "Usando
 * dados em cache" e um toast que so aparece quando a busca online falha).
 * Aceita o formato antigo (array puro) para nao perder cache de quem ja usava a tela.
 */
export function getCachedOrdersInfo(): CachedOrdersInfo | null {
  try {
    const bruto = localStorage.getItem(ORDERS_CACHE_KEY);
    if (!bruto) return null;
    const parsed: unknown = JSON.parse(bruto);
    if (Array.isArray(parsed)) return { orders: parsed as PendingOrder[], savedAt: null };
    const info = parsed as Partial<CachedOrdersInfo> | null;
    if (!info || !Array.isArray(info.orders)) return null;
    return { orders: info.orders, savedAt: typeof info.savedAt === "string" ? info.savedAt : null };
  } catch {
    return null;
  }
}

export function getCachedOrders(): PendingOrder[] | null {
  return getCachedOrdersInfo()?.orders ?? null;
}

export function saveCachedOrders(orders: PendingOrder[], savedAt: Date = new Date()) {
  localStorage.setItem(ORDERS_CACHE_KEY, JSON.stringify({ orders, savedAt: savedAt.toISOString() }));
}

/**
 * Quantidade conferida a partir do que foi digitado. O campo e `input type=number` e
 * a coluna e integer, entao 2,7 virava 2 sem aviso; aqui a truncagem e explicita para a
 * tela poder dizer que a fracao foi descartada.
 */
export function parseQuantidade(texto: string): { valor: number; descartouFracao: boolean } {
  const normalizado = texto.replace(",", ".").trim();
  if (normalizado === "") return { valor: 0, descartouFracao: false };
  const numero = Number(normalizado);
  if (!Number.isFinite(numero) || numero <= 0) return { valor: 0, descartouFracao: false };
  const valor = Math.floor(numero);
  return { valor, descartouFracao: numero !== valor };
}

/** Linha de um pedido complementar: saldo nao entregue de um item. */
export interface PendingLine {
  descricao: string;
  quantidade: number;
  unidade: string;
  valor_unitario: number;
  valor_total: number;
  pim_product_id?: string | null;
  pim_variant_id?: string | null;
  codigo_fornecedor?: string | null;
  ncm?: string | null;
  ipi_rate?: number | null;
}

/** Itens com saldo a receber, ja com a quantidade restante calculada. */
export function buildPendingLines(
  itens: PendingOrder["itens"],
  receivedQty: Record<string, number>,
): PendingLine[] {
  return itens
    .map((item) => ({ item, remaining: item.quantidade - (receivedQty[item.id] || 0) }))
    .filter(({ remaining }) => remaining > 0)
    .map(({ item, remaining }) => ({
      descricao: item.descricao,
      quantidade: remaining,
      unidade: item.unidade || "un",
      valor_unitario: item.valor_unitario,
      valor_total: remaining * item.valor_unitario,
      pim_product_id: item.pim_product_id ?? null,
      pim_variant_id: item.pim_variant_id ?? null,
      codigo_fornecedor: item.codigo_fornecedor ?? null,
      ncm: item.ncm ?? null,
      ipi_rate: item.ipi_rate ?? null,
    }));
}

/**
 * Uma linha so esta recebida quando a quantidade recebida cobre a pedida.
 * Usar `> 0` marcava o pedido como `entregue` com 1 unidade de 100, e o trigger
 * `trg_pedido_entregue_status` entao liberava pagamento e concluia a solicitacao.
 */
export function isLineComplete(item: { quantidade: number }, recebida: number): boolean {
  return recebida >= item.quantidade;
}

/** Status do pedido apos o recebimento; `undefined` quando nada foi recebido. */
export function statusFromReceived(
  items: { id: string; quantidade: number }[],
  receivedQty: Record<string, number>,
): "entregue" | "parcial" | undefined {
  const total = items.reduce((sum, item) => sum + (receivedQty[item.id] || 0), 0);
  if (total <= 0) return undefined;
  return items.every((item) => isLineComplete(item, receivedQty[item.id] || 0))
    ? "entregue"
    : "parcial";
}

/**
 * Transicoes aceitas por `validate_pedido_status_transition` (trigger
 * `trg_validate_pedido_status`) restritas ao caminho que o recebimento percorre.
 * O contrato completo vive em src/features/pedidos/hooks/usePedidos.ts.
 */
const TRANSICOES_RECEBIMENTO: Record<string, string[]> = {
  pendente: ['aprovado'],
  aprovado: ['em_transito', 'enviado'],
  enviado: ['em_transito', 'entregue'],
  em_transito: ['entregue', 'parcial'],
  entregue: ['parcial'],
  parcial: ['entregue'],
};

/**
 * Sequencia de status a gravar para sair de `atual` e chegar em `alvo` sem
 * violar o trigger: `aprovado`/`enviado` nao aceitam `entregue`/`parcial`
 * direto, entao a mercadoria passa por `em_transito` no mesmo fluxo.
 * `[]` quando o pedido ja esta no alvo; `null` quando nao existe caminho legal.
 */
export function caminhoDeStatus(
  atual: string,
  alvo: 'entregue' | 'parcial',
): string[] | null {
  if (atual === alvo) return [];
  const fila: string[][] = [[atual]];
  const visitados = new Set<string>([atual]);
  while (fila.length > 0) {
    const caminho = fila.shift() as string[];
    const ultimo = caminho[caminho.length - 1];
    for (const proximo of TRANSICOES_RECEBIMENTO[ultimo] || []) {
      if (visitados.has(proximo)) continue;
      const novo = [...caminho, proximo];
      if (proximo === alvo) return novo.slice(1);
      visitados.add(proximo);
      fila.push(novo);
    }
  }
  return null;
}

/** Campos que o recebimento escreve em `pedidos` ao registrar a entrega. */
export interface CamposStatusPedido {
  status?: string;
  observacoes?: string | null;
  data_entrega?: string;
}

/** Atualiza `pedidos` e devolve o erro do PostgREST (nunca lanca). */
export type AtualizarPedido = (
  pedidoId: string,
  campos: CamposStatusPedido,
) => Promise<{ error: { message: string } | null }>;

/**
 * Grava o status pelo caminho que o trigger aceita, um UPDATE por transicao, e
 * devolve a mensagem de erro quando um deles falha. Antes disso o erro do
 * UPDATE era descartado e a tela anunciava "recebimento registrado" com o
 * pedido intacto.
 */
export async function aplicarStatusRecebimento(
  atualizarPedido: AtualizarPedido,
  pedidoId: string,
  statusAtual: string,
  alvo: 'entregue' | 'parcial',
  observacoes: string | null = null,
): Promise<string | null> {
  const caminho = caminhoDeStatus(statusAtual, alvo);
  if (!caminho) return `Transicao de status invalida: ${statusAtual} -> ${alvo}`;

  // Sem transicao a aplicar, um UPDATE so para as observacoes do recebimento.
  const passos: (string | null)[] = caminho.length > 0 ? caminho : [null];
  for (const [i, status] of passos.entries()) {
    const campos: CamposStatusPedido = {};
    if (status) campos.status = status;
    if (i === 0 && observacoes !== null) campos.observacoes = observacoes;
    if (status === 'entregue') campos.data_entrega = new Date().toISOString().split('T')[0];
    const { error } = await atualizarPedido(pedidoId, campos);
    if (error) return error.message;
  }
  return null;
}

/** Atualiza a quantidade recebida de um item; o resultado do PostgREST nunca lanca. */
export type AtualizarItem = (
  itemId: string,
  quantidade: number,
  quantidadeBase?: number | null,
) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;

/**
 * Grava a quantidade recebida de cada item conferindo o erro e as linhas afetadas:
 * a RLS filtra a linha em silencio (0 linhas, sem erro) e o supabase-js nao lanca,
 * entao a tela anunciava recebimento registrado com a quantidade intacta. Devolve a
 * mensagem do primeiro item que nao gravou, ou null quando todos gravaram.
 */
export async function gravarItensRecebidos(
  items: { item_id: string; quantidade_recebida: number; quantidade_base?: number | null }[],
  atualizarItem: AtualizarItem,
): Promise<string | null> {
  for (const item of items) {
    const { data, error } = await atualizarItem(
      item.item_id,
      item.quantidade_recebida,
      item.quantidade_base,
    );
    if (error) return `Item ${item.item_id}: ${error.message}`;
    if (!data || data.length === 0) {
      // Com `quantidade_base` o UPDATE tambem casa 0 linhas quando outro recebedor
      // gravou no meio da conferencia: a quantidade dele fica no banco e esta entrada
      // volta para a fila em vez de sobrescrever a contagem alheia.
      return item.quantidade_base === undefined
        ? `Item ${item.item_id}: nenhuma linha atualizada (sem permissao ou fora da empresa)`
        : `Item ${item.item_id}: a quantidade recebida mudou no banco desde a abertura do pedido (outra conferencia) ou a linha esta fora da sua empresa — recarregue o pedido`;
    }
  }
  return null;
}

/** Observacoes do recebimento consolidadas para a coluna `pedidos.observacoes`. */
export function buildReceivingObservation(
  itemNotes: Record<string, string>,
  generalNote: string,
  existente: string | null = null,
): string | null {
  const lines = Object.entries(itemNotes)
    .map(([, note]) => note.trim())
    .filter(Boolean);
  const parts: string[] = [];
  if (lines.length > 0) parts.push(`Itens: ${lines.join(" | ")}`);
  if (generalNote.trim()) parts.push(generalNote.trim());
  // Sem nota nova devolve null: `aplicarStatusRecebimento` so grava observacoes
  // quando recebe uma string, entao null preserva a observacao que a OC gravou.
  if (parts.length === 0) return null;
  const nova = parts.join(" — ");
  const anterior = existente?.trim();
  if (!anterior) return nova;
  // O sync offline repete a gravacao: sem esta checagem a nota seria duplicada.
  if (anterior.includes(nova)) return anterior;
  return `${anterior} — ${nova}`;
}

/** Data de previsao do pedido complementar: 7 dias a frente, em YYYY-MM-DD. */
export function defaultForecastDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
}
