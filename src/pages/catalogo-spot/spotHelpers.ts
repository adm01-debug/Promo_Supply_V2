import { toast } from '@/lib/feedbackToast';

/** As 6 coleções multi-valor do campo `Catalogs` da API oficial SPOT. */
export const SPOT_COLLECTIONS: readonly string[] = [
  'SPOT',
  'Stockout',
  'Our Nature',
  'Últimas Chegadas',
  'Novidades',
  'Agendas 2026',
];

export interface SpotCategoryFilter {
  name: string;
  /** TypeCode legado (numérico curto). */
  legacy: string | null;
  /** TypeCodes do sistema novo (zero-padded). Filtro sempre usa OR com o legado. */
  modern: string[];
}

/** Categorias oficiais — dois sistemas de TypeCode coexistem, filtrar com OR. */
export const SPOT_CATEGORY_FILTERS: readonly SpotCategoryFilter[] = [
  { name: 'Squeezes & Copos', legacy: '10', modern: ['0035'] },
  { name: 'Tecnologia', legacy: '3', modern: ['0029'] },
  { name: 'Casa, Restauração & Bar', legacy: '8', modern: ['0036'] },
  { name: 'Escrita', legacy: '2', modern: ['0031'] },
  { name: 'Sacolas & Bolsas Térmicas', legacy: '9', modern: ['0033'] },
  { name: 'Mochilas, Malas & Pastas', legacy: '5', modern: ['0032'] },
  { name: 'Escritório', legacy: '4', modern: ['0030'] },
  { name: 'Chaveiros', legacy: '7', modern: ['0038'] },
  { name: 'Sol & Chuva', legacy: '11', modern: ['0040'] },
  { name: 'Pessoal & Viagem', legacy: '6', modern: ['0037'] },
  { name: 'Esporte & Ar Livre', legacy: null, modern: ['0028', '0034'] },
  { name: 'Criança & Escolar', legacy: '12', modern: ['0039'] },
  { name: 'SUCO (Camisetas)', legacy: '23', modern: [] },
];


export const STATUS_CONFIG: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
  'Submetida': { variant: 'outline', label: 'Submetida' },
  'Em processamento': { variant: 'secondary', label: 'Em processamento' },
  'Processada': { variant: 'outline', label: 'Processada' },
  'Aguardando Pagamento': { variant: 'outline', label: 'Aguardando Pagamento' },
  'Pago': { variant: 'default', label: 'Pago' },
  'Pendencia Layout': { variant: 'secondary', label: 'Pendência Layout' },
  'Em Separação': { variant: 'secondary', label: 'Em Separação' },
  'Em Produção': { variant: 'default', label: 'Em Produção' },
  'Expedida': { variant: 'default', label: 'Expedida' },
  'Anulada': { variant: 'destructive', label: 'Anulada' },
};

export const openExternalSpotUrl = (rawUrl: string) => {
  try {
    const url = new URL(rawUrl, 'https://www.spotgifts.com.br');
    if (url.hostname !== 'www.spotgifts.com.br' && url.hostname !== 'spotgifts.com.br') {
      toast.error('URL externa inválida bloqueada por segurança');
      return;
    }
    window.open(url.toString(), '_blank', 'noopener,noreferrer');
  } catch {
    toast.error('Não foi possível abrir o link');
  }
};

export const extractSpotProductId = (rawValue: string, fallback = '') => {
  try {
    const url = new URL(rawValue, 'https://www.spotgifts.com.br');
    return url.pathname.match(/\/(\d+)\/?$/)?.[1] || url.searchParams.get('prod') || fallback;
  } catch {
    return fallback;
  }
};

/**
 * QA-165 / L03: regra de quantidade do carrinho SPOT.
 *
 * `updateCartQuantity` existia no hook e a acao `updateCartQty` existia na edge,
 * mas a aba Carrinho nao mostrava nem a quantidade nem controle para troca-la --
 * so dava para adicionar e remover. Quem quisesse 10 em vez de 1 tinha de remover
 * e adicionar de novo. Esta funcao e a regra, separada da tela para ser testavel.
 *
 * @param atual     quantidade no carrinho; `undefined` quando o portal nao informa
 * @param delta     +1 ou -1
 * @param estoque   `stockAvailable` do item; 0 ou negativo = desconhecido, nao limita
 * @returns a nova quantidade, ou `null` quando a mudanca nao e permitida (a tela
 *          desabilita o botao em vez de chamar o fornecedor sem efeito).
 */
export const proximaQuantidadeCarrinho = (
  atual: number | undefined,
  delta: number,
  estoque: number,
): number | null => {
  const base = Number.isFinite(atual) && (atual as number) > 0 ? Math.floor(atual as number) : 1;
  const alvo = base + Math.trunc(delta);

  // Abaixo de 1 e remocao, nao atualizacao: a tela tem o botao de lixeira para isso.
  if (alvo < 1) return null;

  // Estoque desconhecido (0 ou negativo) nao impede aumentar: o portal e a fonte
  // final da verdade e recusa o que nao tem. Travar aqui esconderia item valido.
  const teto = estoque > 0 ? Math.floor(estoque) : Number.POSITIVE_INFINITY;
  if (alvo > teto) return null;

  if (alvo === base) return null;
  return alvo;
};

/**
 * QA J10-13: o botao de adicionar mandava quantidade fixa 1 e ignorava o minimo de
 * compra do fornecedor (`min_quantity` da variante no PIM), entao o pedido ia menor
 * que o lote minimo e o fornecedor recusava — ou pior, cobrava o lote e entregava o
 * pedido antigo. A regra fica aqui para ser testada sem a tela.
 *
 * @param digitada  valor que o comprador digitou no campo
 * @param minimo    `min_quantity` do produto; ausente/0/negativo = sem minimo
 * @returns quantidade a enviar, ou `null` quando o valor nao serve (a tela avisa)
 */
export const quantidadeDeCompra = (digitada: number, minimo?: number | null): number | null => {
  if (!Number.isFinite(digitada)) return null;
  const alvo = Math.floor(digitada);
  if (alvo < 1) return null;
  const piso = typeof minimo === 'number' && Number.isFinite(minimo) && minimo > 0 ? Math.ceil(minimo) : 1;
  if (alvo < piso) return null;
  return alvo;
};
