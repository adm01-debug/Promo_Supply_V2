/**
 * Versionamento de contrato por funcao (v1, v2, ...).
 *
 * Problema que resolve: webhook nao tem deploy coordenado. Quando o formato do
 * payload muda, o emissor (fornecedor, IdP, outro sistema do ecossistema) so
 * troca quando quiser — e ate la os dois formatos chegam no mesmo endpoint. Sem
 * versao declarada, a edge ou recusa o emissor velho (os 422 em cadeia que o
 * registro de eventos ja tinha resolvido para o barramento, ver
 * ./promo-tarefas/contrato.ts) ou aceita os dois com `if` espalhado pelo handler.
 *
 * Aqui a versao e resolvida UMA vez, na borda, e o handler recebe sempre a forma
 * da versao atual: `migrar` sobe o payload antigo. Handler nao sabe que v1 existe.
 *
 * Ordem de resolucao da versao pedida:
 *   1. header `X-Contract-Version` (ex.: "v2"; aceita "2" e "V2")
 *   2. campo `contract_version` no corpo (emissor que nao controla header)
 *   3. `padrao` do contrato — o que o emissor legado manda hoje, sem pedir nada
 *
 * Versao desconhecida e 422 `versao_de_contrato_desconhecida`, nunca 500 nem
 * "tenta no schema mais novo e ve se cola".
 */

// @ts-ignore - Deno remote import
import type { z } from "https://esm.sh/zod@3.22.4";
import {
  ErroDeContrato,
  erroCorpoNaoEJson,
  erroDeIssuesZod,
  erroVersaoDesconhecida,
  type ContratoRef,
} from "./contrato_erro.ts";

/** Marca de descontinuacao de uma versao que ainda e aceita. */
export interface Descontinuacao {
  /** AAAA-MM-DD em que a versao passou a ser desencorajada. */
  desde: string;
  /** AAAA-MM-DD em que deixa de ser aceita. Vira header `Sunset`. */
  sunset?: string;
  /** Versao que a substitui, ex.: "v2". */
  sucessora: string;
}

export interface VersaoDeContrato {
  versao: string;
  // `z.ZodTypeAny` e nao `ZodSchema<T>`: os contratos usam `.transform()` e
  // `discriminatedUnion`, cujos tipos de entrada e saida diferem.
  schema: z.ZodTypeAny;
  descontinuada?: Descontinuacao;
  /**
   * Sobe o payload ja validado desta versao para a forma da versao `atual`.
   * Ausente na propria versao atual.
   */
  migrar?: (dados: Record<string, unknown>) => Record<string, unknown>;
}

export interface ContratoVersionado {
  nome: string;
  /** Chaveado por "v1", "v2", ... */
  versoes: Record<string, VersaoDeContrato>;
  /** Versao aplicada quando o emissor nao pede nenhuma. */
  padrao: string;
  /** Versao recomendada; e para a forma dela que `migrar` converte. */
  atual: string;
}

export interface CorpoResolvido<T = Record<string, unknown>> {
  /** Ja na forma da versao `atual`, com `migrar` aplicado se preciso. */
  dados: T;
  /** Versao que o emissor de fato usou. */
  versao: string;
  descontinuada?: Descontinuacao;
  contrato: ContratoRef;
}

/** "2", "v2", "V2" e " v2 " viram "v2". Qualquer outra coisa volta como veio. */
export function normalizarVersao(bruta: string): string {
  const s = bruta.trim().toLowerCase();
  if (/^\d+$/.test(s)) return `v${s}`;
  return s;
}

/**
 * Le a versao pedida pelo emissor. `null` quando nao pediu nenhuma — ai vale o
 * `padrao`, e e isso que mantem o emissor legado funcionando sem tocar nele.
 */
export function versaoPedida(
  req: Request,
  corpo: unknown,
): string | null {
  const header = req.headers.get("X-Contract-Version");
  if (header && header.trim()) return normalizarVersao(header);

  if (corpo && typeof corpo === "object" && !Array.isArray(corpo)) {
    const doCorpo = (corpo as Record<string, unknown>).contract_version;
    if (typeof doCorpo === "string" && doCorpo.trim()) return normalizarVersao(doCorpo);
    if (typeof doCorpo === "number") return normalizarVersao(String(doCorpo));
  }

  return null;
}

/**
 * Valida `corpo` contra a versao resolvida e devolve os dados na forma atual.
 * Lanca `ErroDeContrato` (422) em versao desconhecida ou payload invalido.
 *
 * Nao le a Request: recebe o corpo ja parseado para o chamador poder reusar o
 * mesmo corpo em assinatura HMAC (webhook assinado le o corpo cru antes).
 */
export function validarContratoVersionado<T = Record<string, unknown>>(
  contrato: ContratoVersionado,
  req: Request,
  corpo: unknown,
): CorpoResolvido<T> {
  const conhecidas = Object.keys(contrato.versoes);
  const pedida = versaoPedida(req, corpo);
  const alvo = pedida ?? contrato.padrao;

  const def = contrato.versoes[alvo];
  if (!def) {
    throw erroVersaoDesconhecida(contrato.nome, alvo, conhecidas);
  }

  const ref: ContratoRef = { name: contrato.nome, version: alvo };
  const r = def.schema.safeParse(corpo);
  if (!r.success) {
    throw erroDeIssuesZod(r.error.errors, ref);
  }

  // `migrar` so existe em versao antiga; a atual ja esta na forma final.
  const dados = def.migrar
    ? def.migrar(r.data as Record<string, unknown>)
    : (r.data as Record<string, unknown>);

  return {
    dados: dados as T,
    versao: alvo,
    descontinuada: def.descontinuada,
    contrato: ref,
  };
}

/**
 * Le o corpo da Request e valida. Use quando a funcao NAO precisa do corpo cru.
 * JSON quebrado vira 422 `corpo_nao_e_json` (antes virava 500 nas edges que
 * faziam `await req.json()` sem try).
 */
export async function lerContratoVersionado<T = Record<string, unknown>>(
  contrato: ContratoVersionado,
  req: Request,
): Promise<CorpoResolvido<T>> {
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    throw erroCorpoNaoEJson({ name: contrato.nome, version: contrato.padrao });
  }
  return validarContratoVersionado<T>(contrato, req, corpo);
}

/**
 * Headers que anunciam a versao aplicada e, se for o caso, a descontinuacao.
 * `Deprecation`/`Sunset` seguem o uso corrente de RFC 8594 / RFC 9745.
 */
export function headersDeContrato(r: CorpoResolvido<unknown>): Record<string, string> {
  const h: Record<string, string> = { "X-Contract-Version": r.versao };
  if (r.descontinuada) {
    h["Deprecation"] = "true";
    h["X-Contract-Successor-Version"] = r.descontinuada.sucessora;
    if (r.descontinuada.sunset) h["Sunset"] = r.descontinuada.sunset;
  }
  return h;
}

/** Reexport para o chamador nao precisar importar dos dois modulos. */
export { ErroDeContrato };
