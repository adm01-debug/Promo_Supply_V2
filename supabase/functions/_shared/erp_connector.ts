/**
 * Conector ERP gen?rico (REST/JSON).
 *
 * O `erp-sync` respondia 501 para qualquer conex?o. Em vez de fingir sucesso,
 * este m?dulo executa a sincroniza??o real contra o endpoint configurado na
 * pr?pria conex?o (`erp_connections.settings.endpoints[entity]`), com o
 * mapeamento de campos tamb?m em `settings.fields[entity]`. Funciona para
 * qualquer ERP que exponha REST/JSON: Bling, Omie, Tiny, Sankhya, Senior ou um
 * middleware pr?prio -- o formato espec?fico de cada um vira configura??o,
 * n?o c?digo novo.
 *
 * Regra de ouro: nada ? inventado. Se a conex?o n?o tem endpoint configurado,
 * a sincroniza??o falha com mensagem expl?cita em vez de reportar sucesso.
 */

const ENC_LABEL = "erpcred";
const ENC_VERSION = "v1";
const KDF_ALGO = "aesgcm";

let cachedKey: CryptoKey | null = null;

async function getKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;
  const raw = Deno.env.get("PSV2_ENCRYPTION_KEY");
  if (!raw || raw.length < 32) {
    throw new Error("PSV2_ENCRYPTION_KEY ausente ou muito curta (min. 32 chars)");
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  cachedKey = await crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
  return cachedKey;
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Abre o payload gravado por `erp-credential-encrypt`. */
export async function decryptErpCredentials(payload: string): Promise<Record<string, string>> {
  const prefix = `${ENC_LABEL}::${ENC_VERSION}::${KDF_ALGO}::`;
  if (!payload.startsWith(prefix)) {
    throw new Error("credencial ERP em formato desconhecido");
  }
  const raw = fromBase64(payload.slice(prefix.length));
  if (raw.length <= 12) throw new Error("credencial ERP corrompida");
  const iv = raw.slice(0, 12);
  const cipher = raw.slice(12);
  const key = await getKey();
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}

export interface ErpConnection {
  id: string;
  tenant_id: string;
  erp_type: string;
  base_url: string;
  auth_type: string;
  credentials_encrypted: string;
  settings: {
    endpoints?: Record<string, string>;
    fields?: Record<string, Record<string, string>>;
    page_size?: number;
  } | null;
}

export interface ErpFetchResult {
  entity: string;
  rows: Array<Record<string, unknown>>;
  total: number;
}

/** Monta os headers conforme o tipo de autentica??o da conex?o. */
export function buildAuthHeaders(
  authType: string,
  creds: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  switch (authType) {
    case "api_key":
      if (creds.apiKey) headers["X-Api-Key"] = creds.apiKey;
      break;
    case "bearer":
      if (creds.token) headers["Authorization"] = `Bearer ${creds.token}`;
      break;
    case "basic":
      if (creds.username !== undefined) {
        headers["Authorization"] = `Basic ${btoa(`${creds.username}:${creds.password ?? ""}`)}`;
      }
      break;
    case "oauth2":
      if (creds.accessToken) headers["Authorization"] = `Bearer ${creds.accessToken}`;
      break;
    default:
      break;
  }
  return headers;
}

/** Extrai a lista de registros da resposta, aceitando os formatos usuais. */
export function extractRows(body: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(body)) return body as Array<Record<string, unknown>>;
  if (body && typeof body === "object") {
    const obj = body as Record<string, unknown>;
    for (const key of ["data", "items", "results", "registros", "content"]) {
      if (Array.isArray(obj[key])) return obj[key] as Array<Record<string, unknown>>;
    }
  }
  return [];
}

/** Aplica o mapeamento `campoErp -> campoLocal` configurado na conex?o. */
export function mapRow(
  row: Record<string, unknown>,
  fieldMap: Record<string, string> | undefined,
): Record<string, unknown> {
  if (!fieldMap || Object.keys(fieldMap).length === 0) return row;
  const out: Record<string, unknown> = {};
  for (const [source, target] of Object.entries(fieldMap)) {
    if (source in row) out[target] = row[source];
  }
  return out;
}

export class ErpConfigError extends Error {}

/**
 * Executa o GET no endpoint da entidade e devolve os registros j? mapeados.
 * Lan?a `ErpConfigError` quando a conex?o n?o tem o endpoint configurado --
 * o chamador transforma isso em falha real, nunca em sucesso.
 */
export async function fetchEntity(
  connection: ErpConnection,
  entity: string,
  action: "pull" | "push",
  signal: AbortSignal,
): Promise<ErpFetchResult> {
  if (action === "push") {
    throw new ErpConfigError(
      "envio para o ERP (push) ainda nao suportado: use pull para ler (nada e importado) ou configure um adaptador",
    );
  }

  const endpoint = connection.settings?.endpoints?.[entity];
  if (!endpoint) {
    throw new ErpConfigError(
      `conexao ${connection.erp_type} sem endpoint configurado para '${entity}' (settings.endpoints.${entity})`,
    );
  }

  const creds = await decryptErpCredentials(connection.credentials_encrypted);
  const headers = buildAuthHeaders(connection.auth_type, creds);
  const url = new URL(endpoint, connection.base_url).toString();

  const response = await fetch(url, { method: "GET", headers, signal });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`ERP respondeu ${response.status} em ${entity}: ${detail}`);
  }

  const body = await response.json();
  const raw = extractRows(body);
  const fieldMap = connection.settings?.fields?.[entity];
  const rows = raw.map((row) => mapRow(row, fieldMap));
  return { entity, rows, total: rows.length };
}
