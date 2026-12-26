/**
 * Resposta unica de falha de contrato (HTTP 422).
 *
 * Por que existe: ate aqui cada edge devolvia a sua propria forma de erro de
 * payload. `validateBody` (./validation.ts) juntava os issues do Zod numa unica
 * string ("Validation error: a.b: msg, c: msg") e `errorResponse` reconstruia
 * uma lista de campos quebrando essa string por ", " (validation.ts:77-82) —
 * entao mensagem de Zod que contem virgula partia o campo ao meio, e o cliente
 * nao tinha como saber QUAL campo reprovou sem reparsear texto.
 *
 * `send-push-notification/index.ts:67` usa `ContractValidator` e devolve 400 com
 * `{ error, detalhes }`; `scim-v2` devolve o formato SCIM; as 9 edges que usam
 * `errorResponse` devolvem 400 com `{ error, details: { fields: string[] } }`.
 * Tres formatos para a mesma falha.
 *
 * O contrato unico desta casa, a partir daqui:
 *
 *   HTTP 422
 *   {
 *     "code": "contrato_invalido",
 *     "message": "<frase curta em PT-BR>",
 *     "fields": [{ "field": "solicitacao.id", "rule": "invalid_string", "message": "..." }],
 *     "contract": { "name": "ai-negotiation", "version": "v1" },
 *     "requestId": "req_ab12cd34",
 *     "status": "error",
 *     "timestamp": "2026-12-25T00:00:00.000Z",
 *     "error": "<message>"   // compat: o front le `error` em varios pontos
 *   }
 *
 * `error` repete `message` de proposito: `supabase.functions.invoke` entrega o
 * corpo cru ao chamador, e trocar a chave quebraria quem ja le `error`.
 */

/** Um campo reprovado. `rule` e o codigo da regra (do Zod ou nosso). */
export interface CampoInvalido {
  field: string;
  rule: string;
  message: string;
}

/** Codigos de falha de contrato. Fechado de proposito: cliente pode ramificar. */
export type CodigoContrato =
  | "contrato_invalido"
  | "corpo_nao_e_json"
  | "versao_de_contrato_desconhecida";

export interface ContratoRef {
  name: string;
  version: string;
}

/**
 * Erro que carrega os campos reprovados ate a borda HTTP.
 *
 * Antes disto a informacao morria em `new Error("Validation error: ...")`: a
 * unica forma de recuperar os campos era parsear a mensagem.
 */
export class ErroDeContrato extends Error {
  readonly code: CodigoContrato;
  readonly fields: CampoInvalido[];
  readonly contract?: ContratoRef;

  constructor(
    code: CodigoContrato,
    message: string,
    fields: CampoInvalido[] = [],
    contract?: ContratoRef,
  ) {
    super(message);
    this.name = "ErroDeContrato";
    this.code = code;
    this.fields = fields;
    this.contract = contract;
  }
}

export function ehErroDeContrato(e: unknown): e is ErroDeContrato {
  // `instanceof` falha quando duas copias do modulo coexistem (import por URL
  // vs. import relativo); a checagem estrutural cobre os dois casos.
  return (
    e instanceof ErroDeContrato ||
    (typeof e === "object" &&
      e !== null &&
      (e as { name?: unknown }).name === "ErroDeContrato" &&
      Array.isArray((e as { fields?: unknown }).fields))
  );
}

/**
 * Issue do Zod, tipado aqui porque `z` entra por esm.sh sob @ts-ignore.
 *
 * `expected`/`received` sao `unknown`: em `ZodInvalidLiteralIssue` eles carregam
 * o proprio valor literal, nao o nome do tipo, e declarar `string` fazia o
 * `deno check` reprovar o repasse de `error.errors` (TS2345).
 */
export interface IssueZod {
  path: (string | number)[];
  message: string;
  code?: string;
  expected?: unknown;
  received?: unknown;
  /** `unrecognized_keys` do Zod: as chaves fora do contrato. O `path` vem vazio. */
  keys?: string[];
}

/**
 * Converte issues do Zod em `fields`.
 *
 * `path` vazio (erro na raiz, ex.: corpo que nao e objeto) vira o campo `_root`
 * em vez de string vazia — sem isso o cliente recebia `"": "Expected object"`.
 */
export function camposDeIssuesZod(issues: IssueZod[]): CampoInvalido[] {
  return issues.flatMap((i) => {
    const base = i.path.length > 0 ? i.path.join(".") : "";
    // `.strict()` reprova com path vazio e as chaves em `keys`. Sem isto a
    // resposta diria so "_root" e quem chamou nao saberia qual campo tirar.
    if (i.code === "unrecognized_keys" && Array.isArray(i.keys) && i.keys.length > 0) {
      return i.keys.map((k) => ({
        field: base ? `${base}.${k}` : String(k),
        rule: i.code ?? "invalid",
        message: i.message,
      }));
    }
    return [{
      field: base || "_root",
      rule: i.code ?? "invalid",
      message: i.message,
    }];
  });
}

/** Monta o `ErroDeContrato` de uma falha de parse do Zod. */
export function erroDeIssuesZod(
  issues: IssueZod[],
  contract?: ContratoRef,
): ErroDeContrato {
  const campos = camposDeIssuesZod(issues);
  const quantos = campos.length;
  const alvo = quantos === 1 ? campos[0].field : `${quantos} campos`;
  return new ErroDeContrato(
    "contrato_invalido",
    `Payload fora do contrato: ${alvo}.`,
    campos,
    contract,
  );
}

/** Corpo que nem JSON e. Campo `_body` para o cliente nao procurar caminho. */
export function erroCorpoNaoEJson(contract?: ContratoRef): ErroDeContrato {
  return new ErroDeContrato(
    "corpo_nao_e_json",
    "Corpo da requisicao nao e JSON valido.",
    [{ field: "_body", rule: "invalid_json", message: "Esperava JSON." }],
    contract,
  );
}

export function erroVersaoDesconhecida(
  nome: string,
  pedida: string,
  conhecidas: string[],
): ErroDeContrato {
  return new ErroDeContrato(
    "versao_de_contrato_desconhecida",
    `Versao de contrato "${pedida}" nao existe para ${nome}.`,
    [
      {
        field: "_contract_version",
        rule: "unknown_version",
        message: `Versoes aceitas: ${conhecidas.join(", ")}.`,
      },
    ],
    { name: nome, version: pedida },
  );
}

/**
 * Schema minimo que `analisarContrato` precisa. Estrutural de proposito: este
 * modulo nao importa zod (seria a terceira copia da lib no grafo da edge).
 */
export interface SchemaParseavel<T> {
  safeParse(valor: unknown): { success: true; data: T } | { success: false; error: { errors: IssueZod[] } };
}

/**
 * Valida `valor` e devolve os dados, ou lanca `ErroDeContrato` (422).
 *
 * Use onde o corpo ja esta parseado (ex.: dentro de `withIdempotency`, que le o
 * corpo cru para derivar a chave). Onde da para ler a Request direto, prefira
 * `validateBody` (./validation.ts) ou `lerContratoVersionado` (./contrato_versao.ts).
 */
export function analisarContrato<T>(
  schema: SchemaParseavel<T>,
  valor: unknown,
  contrato?: ContratoRef,
): T {
  const r = schema.safeParse(valor);
  if (!r.success) throw erroDeIssuesZod(r.error.errors, contrato);
  return r.data;
}

/**
 * Igual a `analisarContrato`, mas recebe o corpo como texto.
 *
 * Texto vazio vira `{}` para o schema decidir o que falta — assim corpo ausente
 * reprova campo a campo em vez de virar "corpo_nao_e_json", que nao diz nada ao
 * cliente sobre o que mandar.
 */
export function analisarTextoJson<T>(
  schema: SchemaParseavel<T>,
  bodyText: string,
  contrato?: ContratoRef,
): T {
  let valor: unknown;
  try {
    valor = JSON.parse(bodyText && bodyText.trim() ? bodyText : "{}");
  } catch {
    throw erroCorpoNaoEJson(contrato);
  }
  return analisarContrato(schema, valor, contrato);
}

/** Status HTTP de cada codigo. Toda falha de contrato e 422, inclusive JSON quebrado. */
export const STATUS_CONTRATO = 422;

/**
 * Resposta 422 unica. `headers` recebe CORS + seguranca do chamador.
 *
 * Nao loga aqui: quem chama ja tem o logger com requestId e decide o nivel
 * (payload invalido de cliente e `warn`, nao `error`).
 */
/**
 * Corpo do 422 sem montar a `Response`, para quem precisa MESCLAR as chaves do
 * formato unico com chaves legadas que outro sistema ja le (os webhooks de
 * evento devolvem `erro: "evento_invalido"` ha varias versoes, e tirar isso
 * quebraria o despachante do emissor).
 */
export function corpoDeContrato(erro: ErroDeContrato, requestId: string) {
  return {
    code: erro.code,
    message: erro.message,
    fields: erro.fields,
    contract: erro.contract,
    requestId,
    status: "error" as const,
    timestamp: new Date().toISOString(),
    error: erro.message,
  };
}

export function respostaDeContrato(
  erro: ErroDeContrato,
  requestId: string,
  headers: Record<string, string> = {},
): Response {
  const corpo = {
    code: erro.code,
    message: erro.message,
    fields: erro.fields,
    contract: erro.contract,
    requestId,
    status: "error" as const,
    timestamp: new Date().toISOString(),
    // Compat: varios pontos do front leem `error`.
    error: erro.message,
  };

  return new Response(JSON.stringify(corpo), {
    status: STATUS_CONTRATO,
    headers: {
      ...headers,
      "Content-Type": "application/json",
      // Diz ao cliente qual versao de contrato foi aplicada na recusa.
      ...(erro.contract ? { "X-Contract-Version": erro.contract.version } : {}),
    },
  });
}
