/**
 * Leitura e contrato do `PunchOutOrderMessage` (cXML) que o fornecedor devolve.
 *
 * Mora fora do `index.ts` porque la o modulo chama `serve()` no import: um teste
 * que importasse o index subiria um servidor. O parse em si e o mesmo de antes
 * (index.ts:17-94); o que mudou esta anotado em `PunchoutCarrinhoContract`.
 */
// @ts-ignore - Deno remote import
import { z } from "https://esm.sh/zod@3.22.4";
import { XMLParser } from "https://esm.sh/fast-xml-parser@4.3.6";
import { safeTruncate } from "../_shared/logLevel.ts";
import { analisarContrato } from "../_shared/contrato_erro.ts";

/** Teto de itens de um carrinho PunchOut. */
export const MAX_ITENS_CARRINHO = 500;

/**
 * O que mudou em relacao ao parse antigo: valor quebrado era CONSERTADO em
 * silencio em vez de recusado.
 *
 *  - `quantity <= 0` ou nao numerica virava 1 (index.ts:83);
 *  - `price` negativo ou nao numerico virava 0 (index.ts:84) -- ou seja, item
 *    entrava na solicitacao de compra com preco zerado;
 *  - carrinho acima de 500 itens era truncado por `slice(0, 500)` (index.ts:69),
 *    e o comprador perdia item sem nenhum aviso.
 *
 * Agora cada um desses vira 422 com o caminho do item. Preco ZERO continua
 * valendo: brinde e item de cortesia sao legitimos no carrinho.
 *
 * `name` continua caindo para "Item" quando o fornecedor nao manda `Description`:
 * o cXML permite isso quando ha `SupplierPartID`, e recusar quebraria emissor
 * valido.
 */
const ItemDoCarrinho = z.object({
  name: z.string().min(1).max(500),
  quantity: z.number().finite().positive("quantity precisa ser maior que zero"),
  price: z.number().finite().min(0, "price nao pode ser negativo"),
  currency: z.string().min(1).max(8),
  supplier_part_id: z.string().max(200).optional(),
  unit: z.string().max(60).optional(),
});

export const PunchoutCarrinhoContract = z.object({
  buyerCookie: z.string().trim().min(1, "BuyerCookie ausente no PunchOutOrderMessage"),
  items: z.array(ItemDoCarrinho)
    .min(1, "carrinho PunchOut sem itens")
    .max(MAX_ITENS_CARRINHO, `carrinho acima de ${MAX_ITENS_CARRINHO} itens`),
});

// HIGH-C4: proper XML parser (was fragile regex + hardcoded mock cart)
const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: true,
  trimValues: true,
});

export interface PunchOutItem {
  name: string;
  quantity: number;
  price: number;
  currency: string;
  supplier_part_id?: string;
  unit?: string;
}

function toArray<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

export function parsePunchOutOrderMessage(xml: string): { buyerCookie: string | null; sharedSecret: string | null; items: PunchOutItem[] } {
  const parsed = xmlParser.parse(xml) as Record<string, unknown>;
  const cxml = (parsed?.cXML ?? parsed?.CXML ?? parsed) as Record<string, unknown>;
  const msg = (cxml?.Message as Record<string, unknown> | undefined) ?? {};
  const pom = (msg?.PunchOutOrderMessage as Record<string, unknown> | undefined) ?? {};
  const buyerCookie = (pom?.BuyerCookie as string | undefined) ?? null;
  const header = (pom?.PunchOutOrderMessageHeader as Record<string, unknown> | undefined) ?? {};
  const defaultCurrency =
    ((header?.Total as Record<string, unknown> | undefined)?.Money as Record<string, unknown> | undefined)
      ?.["@_currency"] as string | undefined;

  // cXML: o shared secret do PunchOut chega no `Header` (nó `Credential`) com
  // `domain="SharedSecret"` e um `Identity`/`SharedSecret` com o valor. Também
  // aceita o nó direto `SharedSecret` por robustez a variações de emissor.
  let sharedSecret: string | null = null;
  const rootHeader = (cxml?.Header as Record<string, unknown> | undefined) ?? {};
  const creds = toArray(rootHeader?.Credential as unknown);
  for (const c of creds) {
    const r = c as Record<string, unknown>;
    if (r?.["@_domain"] === "SharedSecret") {
      const ident = (r?.Identity as Record<string, unknown> | undefined) ?? {};
      sharedSecret = typeof ident?.["#text"] === "string" ? ident["#text"] : null;
      break;
    }
  }
  if (!sharedSecret) {
    const direct = pom?.SharedSecret;
    if (typeof direct === "string") sharedSecret = direct;
  }

  // Sem `slice(0, 500)`: passar do teto agora e recusa do contrato, nao corte
  // silencioso do carrinho.
  const itemIns = toArray(pom?.ItemIn as unknown);
  const items: PunchOutItem[] = itemIns.map((raw) => {
    const r = raw as Record<string, unknown>;
    const detail = (r?.ItemDetail as Record<string, unknown> | undefined) ?? {};
    const unitPrice =
      ((detail?.UnitPrice as Record<string, unknown> | undefined)?.Money as Record<string, unknown> | undefined) ?? {};
    const description = detail?.Description;
    const name = typeof description === "string"
      ? description
      : (description as { "#text"?: string } | undefined)?.["#text"] ?? "Item";
    const quantity = Number(r?.["@_quantity"] ?? 1);
    const price = Number((unitPrice as { "#text"?: unknown })?.["#text"] ?? 0);
    const currency = (unitPrice?.["@_currency"] as string | undefined) ?? defaultCurrency ?? "BRL";
    return {
      name: safeTruncate(String(name), 500),
      // Valor cru: quem recusa e o contrato, logo abaixo.
      quantity,
      price,
      currency,
      supplier_part_id: typeof detail?.SupplierPartID === "string"
        ? safeTruncate(detail.SupplierPartID as string, 200)
        : undefined,
      unit: (detail?.UnitOfMeasure as string | undefined) ?? undefined,
    };
  });

  // O shared secret fica FORA do contrato de proposito: e credencial, conferida
  // em tempo constante no index (index.ts:178-184), e nao pode virar campo de
  // resposta de erro.
  const carrinho = analisarContrato(PunchoutCarrinhoContract, { buyerCookie, items }, {
    name: "punchout-receive",
    version: "v1",
  });
  return { buyerCookie: carrinho.buyerCookie, sharedSecret, items: carrinho.items };
}
