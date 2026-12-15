/**
 * Canal de mensagem interna da Promo Brindes.
 *
 * Regra do dono (14/12/2026): mensagem dirigida a colaborador da Promo sai pelo
 * WhatsApp do Zapp Web, para a pessoa e para o grupo de trabalho. O Supply nao
 * fala com a Evolution: ele chama a edge `external-send-message` do Zapp, que
 * resolve a instancia, o token do Vault, o ledger de idempotencia e espelha a
 * mensagem na inbox — o canal tem um dono so (o Zapp), e os outros sistemas
 * consomem dele.
 *
 * Sem `ZAPP_MENSAGENS_URL` + `ZAPP_MENSAGENS_SECRET` nada sai e nada falha:
 * a resposta e `aguardar`, como no destino da outbox que espera o secret.
 */

// deno-lint-ignore no-explicit-any
type Db = any;

/** Teto da edge: acima disso ela recusa o corpo inteiro. */
export const TEXTO_MAX_ZAPP = 4096;

/** Tempo maximo de espera pela edge do Zapp por envio. */
const ENVIO_TIMEOUT_MS = 10_000;

export type DestinoZapp =
  | { telefone: string }
  | { grupoKey: string };

export type ResultadoZapp =
  | { ok: true; entregues: number; duplicado: boolean }
  | { ok: false; aguardando?: string; motivo?: string };

export interface ConfiguracaoZapp {
  url: string;
  segredo: string;
}

/**
 * Telefone entregavel: E.164 so-digitos com DDI. O Zapp usa a mesma regra
 * (12 a 15 digitos); aceitar menos aqui so trocaria o erro de lugar.
 */
export function telefoneEntregavel(bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;
  const digitos = bruto.replace(/\D/g, "");
  return /^[0-9]{12,15}$/.test(digitos) ? digitos : null;
}

/**
 * Url + segredo da edge do Zapp. Sem os dois, o canal esta desligado.
 * A url precisa ser https: mandar mensagem de colaborador por http em claro
 * expoe o texto no caminho.
 */
export function configuracaoZapp(lerEnv: (nome: string) => string | undefined): ConfiguracaoZapp | null {
  const url = (lerEnv("ZAPP_MENSAGENS_URL") ?? "").trim();
  const segredo = (lerEnv("ZAPP_MENSAGENS_SECRET") ?? "").trim();
  if (!url.startsWith("https://") || segredo.length < 16) return null;
  return { url, segredo };
}

/**
 * Corpo no contrato de `external-send-message`. `recipients[].phone` e
 * `group_keys` sao catalogo do Zapp: o Supply manda o telefone que conhece e a
 * chave do grupo que o Zapp cadastrou.
 */
export function corpoDoEnvio(
  destino: DestinoZapp,
  texto: string,
  requestId: string,
): Record<string, unknown> {
  const base = {
    action: "send",
    project: "promo_supply",
    text: texto,
    request_id: requestId,
  };
  return "grupoKey" in destino
    ? { ...base, audience: "group", group_keys: [destino.grupoKey] }
    : { ...base, audience: "collaborator", recipients: [{ phone: destino.telefone }] };
}

/**
 * Envia uma mensagem pelo Zapp. Nunca lanca: quem chama esta no meio de uma
 * operacao de negocio e perder o aviso nao pode derrubar a operacao.
 */
export async function enviarPeloZapp(
  destino: DestinoZapp,
  texto: string,
  opcoes: {
    lerEnv?: (nome: string) => string | undefined;
    fetcher?: (url: string, init: RequestInit) => Promise<Response>;
    requestId?: string;
    ref?: string;
  } = {},
): Promise<ResultadoZapp> {
  const lerEnv = opcoes.lerEnv ?? ((nome: string) => Deno.env.get(nome));
  const config = configuracaoZapp(lerEnv);
  if (config === null) return { ok: false, aguardando: "canal_zapp_nao_configurado" };

  const limpo = texto.trim();
  if (limpo.length === 0 || limpo.length > TEXTO_MAX_ZAPP) {
    return { ok: false, motivo: "texto_invalido" };
  }
  if ("telefone" in destino && telefoneEntregavel(destino.telefone) === null) {
    return { ok: false, motivo: "telefone_invalido" };
  }
  if ("grupoKey" in destino && destino.grupoKey.trim().length === 0) {
    return { ok: false, motivo: "grupo_invalido" };
  }

  const fetcher = opcoes.fetcher ?? ((url: string, init: RequestInit) => fetch(url, init));
  const requestId = opcoes.requestId ?? crypto.randomUUID();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ENVIO_TIMEOUT_MS);

  try {
    const resposta = await fetcher(config.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cron-secret": config.segredo,
      },
      body: JSON.stringify(corpoDoEnvio(destino, limpo, requestId)),
      signal: abort.signal,
    });
    if (!resposta.ok) {
      await resposta.body?.cancel().catch(() => {});
      return { ok: false, motivo: `zapp_http_${resposta.status}` };
    }
    const dados = await resposta.json().catch(() => null) as
      | { delivered?: number; duplicate?: number; ok?: boolean }
      | null;
    if (dados === null) return { ok: false, motivo: "resposta_ilegivel" };
    const entregues = typeof dados.delivered === "number" ? dados.delivered : 0;
    const duplicado = (typeof dados.duplicate === "number" ? dados.duplicate : 0) > 0;
    if (entregues === 0 && !duplicado) return { ok: false, motivo: "nao_entregue" };
    return { ok: true, entregues, duplicado };
  } catch (erro) {
    return { ok: false, motivo: erro instanceof Error ? erro.message : String(erro) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Grupo de trabalho cadastrado no Zapp, escolhido por proposito
 * (`ZAPP_GRUPO_<PROPOSITO>` carrega a `group_key`). Sem a chave configurada o
 * envio fica aguardando: o Supply nao inventa grupo nem JID.
 */
export async function enviarParaGrupo(
  proposito: string,
  texto: string,
  opcoes: {
    lerEnv?: (nome: string) => string | undefined;
    fetcher?: (url: string, init: RequestInit) => Promise<Response>;
    requestId?: string;
  } = {},
): Promise<ResultadoZapp> {
  const lerEnv = opcoes.lerEnv ?? ((nome: string) => Deno.env.get(nome));
  const chave = (lerEnv(`ZAPP_GRUPO_${proposito.toUpperCase()}`) ?? "").trim();
  if (chave === "") return { ok: false, aguardando: `grupo_nao_configurado:${proposito}` };
  return await enviarPeloZapp({ grupoKey: chave }, texto, opcoes);
}

/**
 * Prioridades que viram mensagem no WhatsApp. Push ja usa high/critical/urgent
 * (notifications.ts:10); WhatsApp e canal mais invasivo, entao entra so o que
 * exige acao imediata. Ajustavel por `ZAPP_MENSAGENS_PRIORIDADES`.
 */
export function prioridadesZapp(lerEnv: (nome: string) => string | undefined): Set<string> {
  const configurado = (lerEnv("ZAPP_MENSAGENS_PRIORIDADES") ?? "").trim();
  const lista = configurado === "" ? "critical,urgent" : configurado;
  return new Set(
    lista.split(",").map((p) => p.trim().toLowerCase()).filter((p) => p.length > 0),
  );
}

export interface AvisoParaColaborador {
  user_id: string;
  type: string;
  title: string;
  message: string;
  priority?: string;
}

/**
 * Fio entre a notificacao in-app e o WhatsApp: resolve o telefone do
 * colaborador em `profiles.phone` e envia. Sem telefone cadastrado nao ha o que
 * enviar — e-mail nunca vira numero por inferencia.
 */
export async function avisarColaboradorPeloZapp(
  supabase: Db,
  aviso: AvisoParaColaborador,
  opcoes: {
    lerEnv?: (nome: string) => string | undefined;
    fetcher?: (url: string, init: RequestInit) => Promise<Response>;
  } = {},
): Promise<ResultadoZapp> {
  const lerEnv = opcoes.lerEnv ?? ((nome: string) => Deno.env.get(nome));
  const prioridade = (aviso.priority ?? "").toLowerCase();
  if (!prioridadesZapp(lerEnv).has(prioridade)) return { ok: false, motivo: "prioridade_fora_do_canal" };
  if (configuracaoZapp(lerEnv) === null) return { ok: false, aguardando: "canal_zapp_nao_configurado" };

  const { data: perfil } = await supabase
    .from("profiles")
    .select("phone, full_name")
    .eq("user_id", aviso.user_id)
    .maybeSingle();
  const telefone = telefoneEntregavel((perfil as { phone?: string | null } | null)?.phone);
  if (telefone === null) return { ok: false, motivo: "colaborador_sem_telefone" };

  const nome = (perfil as { full_name?: string | null } | null)?.full_name ?? "colaborador";
  const texto = `*${aviso.title}*\n\n${aviso.message}\n\n_${nome} — aviso automatico do Promo Supply._`;
  return await enviarPeloZapp({ telefone }, texto, {
    ...opcoes,
    ref: aviso.type,
  });
}