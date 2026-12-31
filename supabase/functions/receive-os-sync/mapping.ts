/**
 * Traducao do evento de fechamento de OS (Promo Design) para uma linha de
 * `solicitacoes` (Promo Supply).
 *
 * Fica em modulo proprio, sem Supabase e sem rede, porque e a parte que mais
 * muda quando o contrato da origem muda — assim da para testar sem banco.
 *
 * Regras de negocio que este arquivo garante:
 *  - `tipo` = 'material'. A tabela so aceita material|servico|equipamento|
 *    urgente|contrato; item personalizado e material que sera fabricado.
 *  - `status` = 'pendente'. E o unico valor que o trigger
 *    a0_guard_solicitacao_escrita aceita na criacao.
 *  - `prioridade` = 'alta' para OS ja fechada: o material tem prazo de entrega
 *    com o cliente, entao entra na frente do pedido de reposicao comum.
 *  - `external_ref` = os_id. Chave de idempotencia: reenvio do dispatcher nao
 *    pode gerar uma segunda solicitacao de compra para a mesma OS.
 *  - `valor_estimado` so quando a origem manda valor NUMERICO. O pedido do
 *    Promo Champions chega aqui sem valor (so texto livre) e a solicitacao
 *    nascia sem estimativa nenhuma: sem valor o trigger
 *    auto_approve_low_value_solicitacao nao decide, a alcada nao decide e a
 *    solicitacao fica pendente para sempre na fila do comprador. Por isso
 *    `valor_estimado: 0` e' proibido -- zero significa "de graca", nao
 *    "nao sei".
 *  - `origem_sistema` diz de onde veio (o `external_ref` sozinho mistura o id
 *    da OS do Design com o id do item do pedido do Champions). Quando a origem
 *    e' o Champions, `champions_pedido_id` e `champions_item_id` viajam ate a
 *    OC e saem no evento `compra.emitida` (contrato v1 exige o id do pedido).
 *    Ausentes ou fora do formato UUID viram null: o payload antigo continua
 *    valendo e a solicitacao nasce do mesmo jeito.
 *  - A O.S. do Design manda os mesmos dois ids, e sem eles e recusada: o item e a chave que
 *    impede comprar duas vezes o que o vendedor e o Design pedem (ver `decidirCompra`).
 *  - `produto_sku` (SKU do Promo Gifts, dono do catalogo) e' gravado na coluna
 *    `solicitacoes.produto_sku`, alem do texto da descricao, para sair em
 *    `compra.emitida` como `dados.itens[].sku` (o Estoki casa com `produtos.sku`).
 */

import { comAvisoDeGravacao, type EventoDeCompras } from "../_shared/tarefasDeCompras.ts";

export interface OsPayload {
  os_id?: unknown;
  os_number?: unknown;
  produto?: unknown;
  produto_sku?: unknown;
  quantidade?: unknown;
  unidade?: unknown;
  tecnica?: unknown;
  material?: unknown;
  empresa?: unknown;
  prazo_entrega?: unknown;
  observacoes?: unknown;
  source?: unknown;
  tenant_id?: unknown;
  solicitante_email?: unknown;
  valor_estimado?: unknown;
  valor_total?: unknown;
  valor?: unknown;
  total?: unknown;
  /** Champions `orders.id`. Vem das duas origens; obrigatorio na O.S. do Design. */
  champions_pedido_id?: unknown;
  /** Champions `order_items.id`. Vem das duas origens; obrigatorio na O.S. do Design. */
  champions_item_id?: unknown;
  /** Cor vendida do item (Champions `order_items`). Texto do cadastro. */
  cor?: unknown;
  /** Local/area de gravacao em texto. */
  local?: unknown;
  /** Pecas que recebem gravacao; pode ser menor que `quantidade`. */
  quantidade_personalizada?: unknown;
  /** Gifts `order_items.id` (linha do orcamento). */
  gifts_item_id?: unknown;
  /**
   * Pares tecnica x area x quantidade do item, como no contrato
   * `pedido.criado` v1. Traz ids do Gifts; nomes em texto quando a origem
   * manda. Ausente = origem antiga, que so manda `tecnica`.
   */
  personalizacoes?: unknown;
  /**
   * Grupo de producao do item (MANUAL P18: pronta-entrega liso, fabricado liso,
   * fabricado personalizado, gravacao externa). O Champions ainda nao manda
   * (RB-053); quando mandar, a solicitacao nasce com o grupo certo em vez de
   * aparecer como pronta-entrega liso na tela de compras.
   */
  grupo_producao?: unknown;
  /** Como no contrato `os.fechada`: `interna` = gravada no Fast; `externa` = fabricado ou gravadora. */
  execucao?: unknown;
  /**
   * Grupo de material do catalogo do Gifts (vidro, porcelana, madeira, metais,
   * tecidos, plastico flexivel/rigido). Decide a sobra de +3% em vidro e
   * porcelana; ausente, a sobra e +2%.
   */
  grupo_material?: unknown;
  /** Nome do vendedor que fechou o pedido (dono da venda no Champions). */
  vendedor_nome?: unknown;
  /** E-mail do vendedor; gravado em minusculas. */
  vendedor_email?: unknown;
  /** Atalho: `vendedor` pode vir como nome em texto ou objeto { nome, email }. */
  vendedor?: unknown;
  /** Apelido de `prazo_entrega`: data em que o cliente precisa receber. */
  data_necessidade?: unknown;
}

export interface OsEventBody {
  event?: unknown;
  correlation_key?: unknown;
  payload?: unknown;
}

/**
 * De onde veio a demanda de compra. O Promo Design manda a OS fechada; o
 * Promo Champions manda o pedido aprovado (orcamento que virou pedido) e, nesse
 * caso, os_id carrega o id do item do pedido.
 */
type Origem = "promo_design" | "promo_champions";

function origemDe(source: unknown): Origem {
  return text(source, 60) === "promo_champions" ? "promo_champions" : "promo_design";
}

const ROTULO_ORIGEM: Record<Origem, string> = {
  promo_design: "Promo Design",
  promo_champions: "Promo Champions",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(value: unknown, max = 500): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function uuidOuNull(value: unknown): string | null {
  const raw = text(value, 64);
  return raw && UUID_RE.test(raw) ? raw : null;
}

function quantidade(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.max(1, Math.round(n));
}

/**
 * Valor em reais. Aceita numero e string numerica; devolve null quando nao veio
 * ou quando nao e' positivo -- `0` nunca e' estimativa (ver comentario do topo).
 */
function valorReais(...candidatos: unknown[]): number | null {
  for (const bruto of candidatos) {
    const n = typeof bruto === "number" ? bruto : Number(bruto);
    if (Number.isFinite(n) && n > 0) return Number(n.toFixed(2));
  }
  return null;
}

function isoDate(value: unknown): string | null {
  const raw = text(value, 40);
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

/**
 * Uma gravacao do item no formato do contrato `pedido.criado` v1. Os ids sao
 * o que a origem garante; nome em texto e' extra que a origem pode mandar.
 */
interface Gravacao {
  tecnica: string | null;
  local: string | null;
  quantidade: number | null;
}

function gravacaoDe(bruto: unknown): Gravacao | null {
  if (!bruto || typeof bruto !== "object") return null;
  const o = bruto as Record<string, unknown>;
  const tecnica = text(o.tecnica, 200) ?? text(o.tecnica_nome, 200) ?? text(o.gifts_tecnica_id, 64);
  const local = text(o.local, 200) ?? text(o.area, 200) ?? text(o.area_nome, 200) ??
    text(o.gifts_area_id, 64);
  const qtd = quantidadeOuNull(o.quantidade);
  if (!tecnica && !local && qtd === null) return null;
  return { tecnica, local, quantidade: qtd };
}

function quantidadeOuNull(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

/** `personalizacoes[]` do contrato; ignora o que nao for objeto valido. */
function gravacoesDe(value: unknown): Gravacao[] {
  if (!Array.isArray(value)) return [];
  return value.map(gravacaoDe).filter((g): g is Gravacao => g !== null);
}

/**
 * Texto unico com tudo que o comprador precisa para mandar fabricar e gravar:
 * tecnica, cor, local e quantas pecas recebem a gravacao. Sem isso a
 * solicitacao chegava com o nome do produto e mais nada, e o comprador tinha
 * que perguntar a cor e o local antes de cotar.
 *
 * Fonte da verdade continua sendo o Champions/Gifts (dono do pedido e do
 * catalogo); aqui so traduzimos o que veio no payload -- nada e' inventado e
 * campo ausente nao vira texto.
 */
function resumoPersonalizacao(payload: OsPayload): string | null {
  const cor = text(payload.cor, 120);
  const local = text(payload.local, 200);
  const qtd = quantidadeOuNull(payload.quantidade_personalizada);
  const gravacoes = gravacoesDe(payload.personalizacoes);

  const partes: string[] = [];
  if (gravacoes.length) {
    const descritas = gravacoes.map((g) => {
      const onde = [g.tecnica, g.local].filter(Boolean).join(" em ");
      return g.quantidade ? `${onde} (${g.quantidade} pç)` : onde;
    });
    partes.push(descritas.join("; "));
  }
  if (cor) partes.push(`cor ${cor}`);
  if (local && !gravacoes.some((g) => g.local === local)) partes.push(`local ${local}`);
  if (qtd) partes.push(`${qtd} pç personalizadas`);

  if (!partes.length) return null;
  return partes.join(", ").slice(0, 1000);
}

/** E-mail normalizado em minusculas ou null quando nao parece e-mail. */
function emailDe(value: unknown): string | null {
  const raw = text(value, 200);
  if (!raw) return null;
  const normalizado = raw.toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizado) ? normalizado : null;
}

/**
 * Forma estruturada da personalizacao do item (coluna `solicitacoes.personalizacao`,
 * RB-071). So entram chaves com valor; item sem personalizacao nenhuma vira null
 * em vez de objeto vazio.
 */
export interface PersonalizacaoEstruturada {
  tecnica?: string;
  cor?: string;
  local?: string;
  quantidade_personalizada?: number;
  /** So da O.S. do Design: `interna` ou `externa`. */
  execucao?: Execucao;
  /** Uma entrada por gravacao; campo ausente na origem fica de fora. */
  gravacoes?: Array<{ tecnica?: string; local?: string; quantidade?: number }>;
}

function personalizacaoDe(payload: OsPayload): PersonalizacaoEstruturada | null {
  const p: PersonalizacaoEstruturada = {};
  const tecnica = text(payload.tecnica, 200);
  const cor = text(payload.cor, 120);
  const local = text(payload.local, 200);
  const qtd = quantidadeOuNull(payload.quantidade_personalizada);
  const gravacoes = gravacoesDe(payload.personalizacoes).map((g) => ({
    ...(g.tecnica ? { tecnica: g.tecnica } : {}),
    ...(g.local ? { local: g.local } : {}),
    ...(g.quantidade ? { quantidade: g.quantidade } : {}),
  }));
  if (tecnica) p.tecnica = tecnica;
  if (cor) p.cor = cor;
  if (local) p.local = local;
  if (qtd) p.quantidade_personalizada = qtd;
  if (gravacoes.length) p.gravacoes = gravacoes;
  const execucao = origemDe(payload.source) === "promo_design" ? execucaoDe(payload.execucao) : null;
  if (execucao) p.execucao = execucao;
  return Object.keys(p).length ? p : null;
}

export type Execucao = "interna" | "externa";

function execucaoDe(value: unknown): Execucao | null {
  const bruto = text(value, 20)?.toLowerCase();
  return bruto === "interna" || bruto === "externa" ? bruto : null;
}

/**
 * O item do pedido tem no maximo duas compras: a do produto (`principal`) e, so quando a
 * gravacao e feita fora, a da gravacao. O banco garante uma de cada
 * (`uq_solicitacoes_item_papel`, migration 20270111172000).
 */
export type PapelCompra = "principal" | "gravacao";

export interface CompraDoItem {
  id: string;
  numero: string;
  papel_compra: PapelCompra | null;
  grupo_producao: string | null;
  origem_sistema: string | null;
  external_ref: string | null;
  personalizacao: { execucao?: unknown } | null;
}

export type DecisaoDeCompra =
  | { acao: "criar"; papel: PapelCompra }
  /** A compra ja existe. `avisar`: quem compra precisa saber que nada novo foi aberto. */
  | { acao: "devolver"; compra: CompraDoItem; avisar: boolean }
  /** A O.S. de gravacao externa chegou antes do pedido e ocupou o lugar da principal. */
  | { acao: "ceder_principal"; compra: CompraDoItem };

/**
 * O vendedor (Champions) e o Design pedem a compra do mesmo item. Quem chega depois so abre
 * outra solicitacao quando ha mesmo duas coisas a comprar: o produto liso e a gravacao fora.
 *
 * `execucao: externa` sozinha nao prova isso: ela vale tambem para o fabricado que ja vem
 * gravado, que e a MESMA compra do pedido. Quem separa e o grupo de producao que o pedido
 * trouxe (`gravacao_externa`). Sem o grupo, nao abre a segunda e avisa quem compra: na
 * duvida, nao comprar.
 */
export function decidirCompra(payload: OsPayload, existentes: CompraDoItem[]): DecisaoDeCompra {
  const gravacao = existentes.find((c) => c.papel_compra === "gravacao");
  const principal = existentes.find((c) => c.papel_compra !== "gravacao");

  if (origemDe(payload.source) === "promo_champions") {
    if (!principal) return { acao: "criar", papel: "principal" };
    const veioDaOsExterna = principal.origem_sistema === "promo_design" &&
      principal.personalizacao?.execucao === "externa";
    if (veioDaOsExterna && !gravacao && normalizarGrupoProducao(payload.grupo_producao) === "gravacao_externa") {
      return { acao: "ceder_principal", compra: principal };
    }
    return { acao: "devolver", compra: principal, avisar: false };
  }

  const osId = text(payload.os_id, 64);
  const mesmaOs = existentes.find((c) => c.external_ref === osId);
  if (mesmaOs) return { acao: "devolver", compra: mesmaOs, avisar: false };
  if (!principal) {
    return gravacao ? { acao: "devolver", compra: gravacao, avisar: true } : { acao: "criar", papel: "principal" };
  }
  if (execucaoDe(payload.execucao) === "externa" && principal.grupo_producao === "gravacao_externa") {
    return gravacao ? { acao: "devolver", compra: gravacao, avisar: true } : { acao: "criar", papel: "gravacao" };
  }
  return { acao: "devolver", compra: principal, avisar: true };
}

/** O item do pedido, chave da compra unica. Null = origem antiga, que nao mandava. */
export function itemDoPedido(payload: OsPayload): string | null {
  return uuidOuNull(payload.champions_item_id);
}

interface Vendedor {
  nome: string | null;
  email: string | null;
}

/**
 * Vendedor que fechou o pedido (RB-071). A origem pode mandar em campos
 * separados (`vendedor_nome`/`vendedor_email`), num objeto `vendedor` ou so
 * como texto. O Promo Champions ainda nao tem campo proprio: o e-mail do
 * vendedor viaja em `solicitante_email` (salespeople.email), entao para essa
 * origem ele serve de `vendedor_email`, e o nome sai do perfil do Supply quando
 * o e-mail tem cadastro (`solicitanteNome`). O Promo Design nao herda esse
 * fallback: la o solicitante e o design, nao um vendedor.
 */
function vendedorDe(
  payload: OsPayload,
  origem: Origem,
  solicitanteNome: string | null,
): Vendedor {
  const objeto = payload.vendedor && typeof payload.vendedor === "object"
    ? payload.vendedor as Record<string, unknown>
    : null;
  const texto = text(payload.vendedor, 200);

  let email = emailDe(payload.vendedor_email) ?? emailDe(objeto?.email) ??
    emailDe(objeto?.email_vendedor);
  let nome = text(payload.vendedor_nome, 200) ?? text(objeto?.nome, 200) ??
    text(objeto?.name, 200) ??
    (texto && !texto.includes("@") ? texto : null);
  if (!email && texto && texto.includes("@")) email = emailDe(texto);

  if (origem === "promo_champions") {
    const emailSolicitante = emailDe(payload.solicitante_email);
    if (!email && emailSolicitante) email = emailSolicitante;
    if (!nome && email && email === emailSolicitante) nome = solicitanteNome;
  }
  return { nome, email };
}

/**
 * Chave de idempotencia da solicitacao (`external_ref`):
 *  - normal: o `os_id` (id da OS no Design ou do item no Champions);
 *  - contrato antigo do Champions, que mandava o id do PEDIDO em `os_id`:
 *    desmembra por item (`pedido:item`), para que dois itens do mesmo pedido
 *    virem duas solicitacoes de compra em vez de uma so (RB-071).
 */
export function chaveIdempotencia(payload: OsPayload): string {
  const osId = text(payload.os_id, 64) ?? "";
  if (origemDe(payload.source) === "promo_champions") {
    const pedidoId = uuidOuNull(payload.champions_pedido_id);
    const itemId = uuidOuNull(payload.champions_item_id);
    if (pedidoId && itemId && osId === pedidoId) return `${pedidoId}:${itemId}`;
  }
  return osId;
}

/**
 * O mesmo payload como evento do quadro Compras: pedido do Champions vira
 * `pedido.criado` (cotar e comprar); O.S. do Design vira `os.fechada` (liberar a
 * compra do fabricado). Quando nao ha tarefa a gerar, devolve o motivo: sem os ids que
 * formam a chave ela duplicaria a cada reenvio; fabricado com gravacao espera a O.S.; e
 * gravacao interna (feita no Fast) ou pronta entrega nao tem fabricado para comprar.
 */
export function eventoDeCompras(
  payload: OsPayload,
): Omit<EventoDeCompras, "evento_id"> | "sem_ids" | "aguarda_os" | "sem_fabricado" {
  const grupo = normalizarGrupoProducao(payload.grupo_producao);
  if (origemDe(payload.source) === "promo_champions") {
    const champions_pedido_id = uuidOuNull(payload.champions_pedido_id);
    const champions_item_id = uuidOuNull(payload.champions_item_id);
    if (!champions_pedido_id || !champions_item_id) return "sem_ids";
    // So o fabricado com gravacao espera a O.S.; `fabricado_liso` se compra ja.
    if (grupo === "fabricado_personalizado") return "aguarda_os";
    const numero = text(payload.os_number, 60) ?? champions_pedido_id;
    const descricao = text(payload.produto, 200) ?? `item do pedido ${numero}`;
    return {
      tipo: "pedido.criado",
      origem: "champions",
      dados: {
        champions_pedido_id,
        champions_item_id,
        numero,
        item: { descricao: grupo ? descricao : comAvisoDeGravacao(descricao), quantidade: quantidade(payload.quantidade) },
      },
    };
  }
  const design_os_id = text(payload.os_id, 64);
  if (!design_os_id) return "sem_ids";
  if (text(payload.execucao, 20) === "interna" || grupo === "pronta_entrega_liso") return "sem_fabricado";
  return {
    tipo: "os.fechada",
    origem: "design",
    dados: { design_os_id, os: text(payload.os_number, 60) ?? design_os_id },
  };
}

/**
 * Os quatro caminhos de producao do MANUAL P18. Mesmos valores do CHECK de
 * `solicitacoes.grupo_producao` na migration `20261221130000`.
 */
export const GRUPOS_PRODUCAO = [
  "pronta_entrega_liso",
  "fabricado_liso",
  "fabricado_personalizado",
  "gravacao_externa",
] as const;

export type GrupoProducao = (typeof GRUPOS_PRODUCAO)[number];

/**
 * Aceita o valor do payload em qualquer caixa/acento e sinônimos que as origens
 * usam ("Fabricado Personalizado", "pronta entrega", "gravação externa").
 * Desconhecido vira null: grupo errado e' pior que grupo ausente, porque a tela
 * de compras decide o caminho de producao por ele.
 */
export function normalizarGrupoProducao(valor: unknown): GrupoProducao | null {
  const bruto = text(valor, 80)
    ?.toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!bruto) return null;
  if (bruto.includes("externa")) return "gravacao_externa";
  if (bruto.includes("personaliza")) return "fabricado_personalizado";
  if (bruto.includes("pronta") || bruto.includes("entrega")) return "pronta_entrega_liso";
  if (bruto.includes("fabricado")) return "fabricado_liso";
  return null;
}

/**
 * Nome do vendedor a partir do perfil do Supply. `handle_new_user()` preenche
 * `full_name` com o e-mail quando o cadastro nasce sem nome; e-mail nao e nome
 * de vendedor, entao esse valor conta como ausente e o `display_name` assume.
 */
export function nomeDoPerfil(
  fullName: unknown,
  displayName: unknown,
  email: string | null | undefined,
): string | null {
  const completo = text(fullName, 200);
  const exibicao = text(displayName, 200);
  const alvo = (email ?? "").trim().toLowerCase();
  const completoUtil = completo && completo.toLowerCase() !== alvo ? completo : null;
  return completoUtil ?? exibicao ?? null;
}

export interface SolicitacaoDraft {
  /** null = o trigger trg_assign_numero_solicitacao gera dentro do INSERT. */
  numero: string | null;
  titulo: string;
  descricao: string;
  tipo: "material";
  status: "pendente";
  prioridade: "alta";
  quantidade: number;
  unidade: string;
  data_necessidade: string | null;
  /** null = a origem nao mandou valor; a alcada e o auto-aprova nao decidem. */
  valor_estimado: number | null;
  observacoes: string;
  tenant_id: string;
  external_ref: string;
  /**
   * Quem pediu. `null` quando o payload nao trouxe `solicitante_email` ou
   * quando esse e-mail nao tem perfil neste banco -- a entrega nao pode
   * parar por isso, mas a solicitacao fica sem dono e sem notificacao.
   */
  solicitante_id: string | null;
  origem_sistema: Origem;
  /** null so no payload antigo do Champions, que nao mandava os ids. */
  champions_pedido_id: string | null;
  champions_item_id: string | null;
  papel_compra: PapelCompra;
  /** SKU do Promo Gifts vindo em `payload.produto_sku`; null quando nao veio. */
  produto_sku: string | null;
  /** null quando a origem nao manda o grupo (Champions hoje, RB-053). */
  grupo_producao: GrupoProducao | null;
  /** null quando a origem nao manda o grupo de material do catalogo. */
  grupo_material: string | null;
  /** Vendedor que fechou o pedido (RB-071); null quando a origem nao mandou. */
  vendedor_nome: string | null;
  vendedor_email: string | null;
  /** Personalizacao estruturada: tecnica, cor, local, pecas e gravacoes. */
  personalizacao: PersonalizacaoEstruturada | null;
}

export class OsPayloadError extends Error {
  constructor(public readonly field: string, message: string) {
    super(message);
    this.name = "OsPayloadError";
  }
}

/**
 * Valida o payload e devolve o que falta. Separado do build porque o handler
 * responde 422 (payload do chamador) e nao 500 (defeito nosso).
 */
export function validateOsPayload(payload: OsPayload): { osId: string; quantidade: number } {
  const osId = text(payload.os_id, 64);
  if (!osId || !UUID_RE.test(osId)) {
    throw new OsPayloadError("os_id", "os_id ausente ou nao e UUID");
  }
  if (!text(payload.os_number, 120)) {
    throw new OsPayloadError("os_number", "os_number ausente");
  }
  if (!text(payload.produto, 500)) {
    throw new OsPayloadError("produto", "produto ausente");
  }
  const qtd = quantidade(payload.quantidade);
  if (!qtd) {
    throw new OsPayloadError("quantidade", "quantidade ausente ou nao positiva");
  }
  if (origemDe(payload.source) === "promo_design") {
    // Sem o item nao ha como saber se o vendedor ja pediu esta compra.
    for (const campo of ["champions_pedido_id", "champions_item_id"] as const) {
      if (!uuidOuNull(payload[campo])) throw new OsPayloadError(campo, `${campo} ausente ou nao e UUID`);
    }
  }
  return { osId, quantidade: qtd };
}

export function buildSolicitacaoDraft(
  payload: OsPayload,
  opts: {
    numero?: string | null;
    tenantId: string;
    solicitanteId?: string | null;
    /** Nome do perfil do solicitante; completa o vendedor do Champions. */
    solicitanteNome?: string | null;
    papel?: PapelCompra;
  },
): SolicitacaoDraft {
  const { osId, quantidade: qtd } = validateOsPayload(payload);
  const osNumber = text(payload.os_number, 120)!;
  const produto = text(payload.produto, 500)!;

  const tecnica = text(payload.tecnica, 200);
  const material = text(payload.material, 200);
  const sku = text(payload.produto_sku, 120);
  const empresa = text(payload.empresa, 200);
  const obsOrigem = text(payload.observacoes, 2000);

  const origem = origemDe(payload.source);
  const rotuloOrigem = ROTULO_ORIGEM[origem];
  const documento = origem === "promo_champions" ? "pedido" : "OS";
  const resumoPersonalizacaoTexto = resumoPersonalizacao(payload);
  const personalizacao = personalizacaoDe(payload);
  const giftsItemId = uuidOuNull(payload.gifts_item_id);
  const papel = opts.papel ?? "principal";
  const grupoProducao = normalizarGrupoProducao(payload.grupo_producao);
  const grupoMaterial = text(payload.grupo_material, 80)?.toLowerCase() ?? null;
  const vendedor = vendedorDe(payload, origem, text(opts.solicitanteNome, 200));
  const vendedorTexto = vendedor.nome ?? vendedor.email;

  const descricaoPartes = [
    `Solicitacao gerada pelo ${documento} ${osNumber} no ${rotuloOrigem}.`,
    papel === "gravacao" ? "So a gravacao: o produto liso tem solicitacao propria." : null,
    `Produto: ${produto}.`,
    sku ? `SKU: ${sku}.` : null,
    tecnica ? `Tecnica: ${tecnica}.` : null,
    resumoPersonalizacaoTexto ? `Personalizacao: ${resumoPersonalizacaoTexto}.` : null,
    material ? `Material: ${material}.` : null,
    `Quantidade: ${qtd}.`,
    empresa ? `Cliente: ${empresa}.` : null,
    vendedorTexto ? `Vendedor: ${vendedorTexto}.` : null,
    obsOrigem ? `Observacoes da OS: ${obsOrigem}` : null,
  ].filter(Boolean);

  const observacoesPartes = [
    `Origem: ${rotuloOrigem} (${documento} ${osNumber})`,
    osId ? `os_id: ${osId}` : null,
    giftsItemId ? `item Gifts: ${giftsItemId}` : null,
    empresa ? `Cliente: ${empresa}` : null,
  ].filter(Boolean);

  return {
    numero: opts.numero ?? null,
    titulo: `${papel === "gravacao" ? "Gravação externa" : "Compra"} p/ ${documento} ${osNumber} — ${produto}`.slice(0, 200),
    descricao: descricaoPartes.join("\n").slice(0, 4000),
    tipo: "material",
    status: "pendente",
    prioridade: "alta",
    quantidade: qtd,
    unidade: text(payload.unidade, 20) ?? "un",
    data_necessidade: isoDate(payload.prazo_entrega) ?? isoDate(payload.data_necessidade),
    valor_estimado: valorReais(
      payload.valor_estimado,
      payload.valor_total,
      payload.valor,
      payload.total,
    ),
    observacoes: observacoesPartes.join(" | ").slice(0, 2000),
    tenant_id: opts.tenantId,
    external_ref: chaveIdempotencia(payload),
    solicitante_id: opts.solicitanteId ?? null,
    origem_sistema: origem,
    champions_pedido_id: uuidOuNull(payload.champions_pedido_id),
    champions_item_id: itemDoPedido(payload),
    papel_compra: papel,
    produto_sku: sku,
    grupo_producao: grupoProducao,
    grupo_material: grupoMaterial,
    vendedor_nome: vendedor.nome,
    vendedor_email: vendedor.email,
    personalizacao,
  };
}
/** Linha pronta para `.insert()`; o Record evita cast no handler. */
export function toInsertRow(draft: SolicitacaoDraft): Record<string, unknown> {
  return { ...draft };
}