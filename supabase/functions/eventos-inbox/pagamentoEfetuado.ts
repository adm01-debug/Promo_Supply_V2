/**
 * RB-013 — receptor do evento `pagamento.efetuado` (Finance -> Supply).
 *
 * Contrato: Promo_Finance_V2 docs/contratos/pagamento-efetuado.md (RB-012). POST assinado
 * (HMAC-SHA256 sobre `<x-timestamp>.<corpo cru>`, janela de 5 min) no kit promo-tarefas
 * (RB-004): assinatura, envelope e resposta HTTP vêm de `_shared/promo-tarefas`.
 *
 * Fluxo (cada degrau é idempotente; o Finance reenvia até 8x enquanto a resposta não for 2xx):
 *   1. confere a assinatura e o envelope; recusa o que não é `pagamento.efetuado` v1 do Finance;
 *   2. `registrar_pagamento_efetuado` (1 transação): inbox por evento_id, parcela paga, comprovante
 *      único por parcela, prazo de produção (B5). Evento repetido não cria nada;
 *   3. baixa o arquivo do link assinado (vale 7 dias), confere tamanho, tipo e sha256 e guarda no
 *      bucket privado; `anexar_arquivo_comprovante` guarda o caminho e avisa o comprador, uma vez.
 *      Falha aqui responde 502: o reenvio do Finance tenta de novo e a inbox não duplica nada.
 */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { recusaDeEvento, recusaDeVersao, VERSAO_ENVELOPE } from './recusaDeContrato.ts';
import { headersDaVersao, versaoDoPagamento } from './versaoDoPagamento.ts';
import { ehErroDeContrato, respostaDeContrato } from '../_shared/contrato_erro.ts';
import { json, lerPostAssinado, UUID } from '../_shared/promo-tarefas/http.ts';
import { lerEnvelope } from '../_shared/promo-tarefas/eventos.ts';

export const TIPO_EVENTO = 'pagamento.efetuado';
export const BUCKET_COMPROVANTES = 'comprovantes';
const LIMITE_BYTES = 10 * 1024 * 1024;
const PREFIXO_URL = '/storage/v1/object/sign/';
const SUFIXO_HOST_STORAGE = '.supabase.co';
const TIMEOUT_DOWNLOAD_MS = 20_000;

const MIMES = {
  'application/pdf': { ext: 'pdf', assinatura: [0x25, 0x50, 0x44, 0x46] },
  'image/png': { ext: 'png', assinatura: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  'image/jpeg': { ext: 'jpg', assinatura: [0xff, 0xd8, 0xff] },
} as const;

const uuid = z.string().regex(UUID);
const instante = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'instante invalido');

export const IdsSchema = z.object({
  supply_pedido_compra_id: uuid,
  supply_pagamento_id: uuid.optional(),
  finance_conta_pagar_id: uuid,
  finance_transferencia_id: uuid,
}).passthrough();

export const DadosSchema = z.object({
  idempotency_key: z.string().regex(/^pagamento\.efetuado:.+/),
  parcela: z.number().int().min(1).max(12),
  total_parcelas: z.number().int().min(1).max(12),
  valor: z.number().positive(),
  valor_solicitado: z.number().positive(),
  data_pagamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meio: z.string().min(1),
  comprovante: z.object({
    bucket: z.string().min(1),
    mime_type: z.enum(['application/pdf', 'image/png', 'image/jpeg']),
    tamanho_bytes: z.number().int().positive().max(LIMITE_BYTES),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    url_assinada: z.string().url(),
    url_expira_em: instante,
  }).passthrough(),
}).passthrough();

export type DadosPagamentoEfetuado = z.infer<typeof DadosSchema>;

type Objeto = Record<string, unknown>;
const ehObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * O Finance fala dois formatos de `pagamento.efetuado` v1, e o Supply aceita os dois:
 *   - RB-012 (até 12/12): `ids.finance_conta_pagar_id`, `ids.finance_transferencia_id`,
 *     `ids.supply_pagamento_id` e `dados.comprovante` = objeto do arquivo;
 *   - contrato do registro central (Finance #955, migration 20261216120000):
 *     `ids.finance_titulo_id`, os outros dois ids em `dados`, `dados.comprovante` = link (texto)
 *     e o arquivo em `dados.comprovante_arquivo`.
 * Devolve sempre o formato RB-012, que é o que `registrar_pagamento_efetuado` lê. Nenhum campo
 * é descartado: o que veio a mais segue em `dados`. Um id que aparece nos dois lugares com
 * valores diferentes fica como veio em `ids`, e o schema/banco decide.
 */
export function normalizarFormato(ids: unknown, dados: unknown): { ids: unknown; dados: unknown } {
  if (!ehObjeto(ids) || !ehObjeto(dados)) return { ids, dados };
  const idsOut: Objeto = { ...ids };
  if (idsOut.finance_conta_pagar_id === undefined && ids.finance_titulo_id !== undefined) {
    idsOut.finance_conta_pagar_id = ids.finance_titulo_id;
  }
  for (const campo of ['finance_transferencia_id', 'supply_pagamento_id'] as const) {
    if (idsOut[campo] === undefined && dados[campo] !== undefined && dados[campo] !== null) idsOut[campo] = dados[campo];
  }
  const dadosOut: Objeto = { ...dados };
  if (!ehObjeto(dados.comprovante) && ehObjeto(dados.comprovante_arquivo)) {
    dadosOut.comprovante = dados.comprovante_arquivo;
  }
  return { ids: idsOut, dados: dadosOut };
}

/** O banco recusou por regra de negócio (OC/parcela que não existem): 422, sem reenvio útil. */
export class RecusaDeNegocio extends Error {
  constructor(public codigo: string, mensagem: string) {
    super(mensagem);
  }
}

export interface ResultadoRegistro {
  repetido: boolean;
  motivo?: string;
  comprovante_id: string | null;
  pedido_id: string | null;
  tenant_id: string | null;
  envio_status: string | null;
  arquivo_pendente: boolean;
}

export interface BancoComprovantes {
  registrar(e: {
    evento_id: string;
    origem: string;
    ocorrido_em: string;
    ids: Record<string, string>;
    dados: Record<string, unknown>;
  }): Promise<ResultadoRegistro>;
  anexar(a: { comprovante_id: string; caminho: string; mime: string; bytes: number; sha256: string }): Promise<boolean>;
  registrarFalha(comprovante_id: string, erro: string): Promise<void>;
}

export interface Armazem {
  guardar(caminho: string, bytes: Uint8Array, mime: string): Promise<void>;
}

class FalhaArquivo extends Error {
  constructor(public motivo: string) {
    super(motivo);
  }
}

/** Link do Storage assinado do Finance: https, sem credencial/porta, host *.supabase.co, bucket declarado. */
export function urlDeDownloadValida(texto: string, bucket: string): URL | null {
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  if (!url.hostname.endsWith(SUFIXO_HOST_STORAGE)) return null;
  if (!url.pathname.startsWith(`${PREFIXO_URL}${bucket}/`)) return null;
  return url;
}

function iniciaCom(bytes: Uint8Array, assinatura: readonly number[]): boolean {
  return assinatura.every((b, i) => bytes[i] === b);
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function lerLimitado(res: Response, limite: number): Promise<Uint8Array<ArrayBuffer>> {
  const partes: Uint8Array[] = [];
  let total = 0;
  const leitor = res.body?.getReader();
  if (!leitor) throw new FalhaArquivo('sem_corpo');
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.length;
    if (total > limite) {
      await leitor.cancel();
      throw new FalhaArquivo('maior_que_o_declarado');
    }
    partes.push(value);
  }
  const bytes = new Uint8Array(total);
  let o = 0;
  for (const p of partes) {
    bytes.set(p, o);
    o += p.length;
  }
  return bytes;
}

/** Baixa e confere o comprovante contra o que o evento declara (tamanho, tipo pelos bytes, sha256). */
export async function baixarComprovante(
  c: DadosPagamentoEfetuado['comprovante'],
  opts: { buscar: typeof fetch; agoraMs: number },
): Promise<{ bytes: Uint8Array<ArrayBuffer>; sha256: string }> {
  if (Date.parse(c.url_expira_em) <= opts.agoraMs) throw new FalhaArquivo('link_expirado');
  const url = urlDeDownloadValida(c.url_assinada, c.bucket);
  if (!url) throw new FalhaArquivo('link_invalido');
  let res: Response;
  try {
    res = await opts.buscar(url, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_DOWNLOAD_MS) });
  } catch (e) {
    throw new FalhaArquivo(`rede:${(e as Error)?.name ?? 'erro'}`);
  }
  if (!res.ok) {
    await res.body?.cancel();
    throw new FalhaArquivo(`http_${res.status}`);
  }
  const bytes = await lerLimitado(res, c.tamanho_bytes);
  if (bytes.length !== c.tamanho_bytes) throw new FalhaArquivo('tamanho_diferente');
  if (!iniciaCom(bytes, MIMES[c.mime_type].assinatura)) throw new FalhaArquivo('tipo_diferente');
  const sha256 = await sha256Hex(bytes);
  if (sha256 !== c.sha256) throw new FalhaArquivo('sha256_diferente');
  return { bytes, sha256 };
}

export function criarHandlerPagamentoEfetuado(opts: {
  segredos: string[];
  banco: BancoComprovantes;
  armazem: Armazem;
  buscar?: typeof fetch;
  agoraMs?: () => number;
  logErro?: (...args: unknown[]) => void;
}): (req: Request) => Promise<Response> {
  const log = opts.logErro ?? console.error;
  return async (req) => {
    const agora = () => opts.agoraMs?.() ?? Date.now();
    const lido = await lerPostAssinado(req, opts.segredos, opts.agoraMs?.());
    if ('resposta' in lido) return lido.resposta;
    const lidoEnvelope = lerEnvelope(lido.corpo);
    if ('erro' in lidoEnvelope) return json({ erro: lidoEnvelope.erro }, 400);
    const e = lidoEnvelope.envelope;

    if (e.tipo !== TIPO_EVENTO) return json({ erro: 'tipo_nao_suportado', tipo: e.tipo }, 422);
    if (e.versao !== VERSAO_ENVELOPE) return recusaDeVersao(TIPO_EVENTO, e.versao);
    if (e.origem !== 'finance' || !e.ocorrido_em) return json({ erro: 'origem_invalida' }, 422);
    // Qual dos dois formatos do Finance chegou (v1 = RB-012, v2 = registro
    // central). So identifica e recusa versao que esta edge nao le; o conteudo
    // segue validado por IdsSchema/DadosSchema depois da normalizacao.
    const lida = versaoDoPagamento(req, e.ids, e.dados);
    if (ehErroDeContrato(lida)) return respostaDeContrato(lida, e.evento_id);
    const cabecalhosVersao = headersDaVersao(lida);

    const normalizado = normalizarFormato(e.ids, e.dados);
    const ids = IdsSchema.safeParse(normalizado.ids);
    const dados = DadosSchema.safeParse(normalizado.dados);
    if (!ids.success || !dados.success) {
      // Antes: 400 com apenas o PRIMEIRO campo errado. Agora: 422 com a lista
      // inteira, prefixada por `ids.`/`dados.` para nao confundir campos de
      // mesmo nome nos dois blocos. `erro` e `campo` seguem no corpo.
      return recusaDeEvento(TIPO_EVENTO, [
        ...(ids.success ? [] : ids.error.issues.map((i) => ({ ...i, path: ['ids', ...i.path] }))),
        ...(dados.success ? [] : dados.error.issues.map((i) => ({ ...i, path: ['dados', ...i.path] }))),
      ]);
    }

    let registro: ResultadoRegistro;
    try {
      registro = await opts.banco.registrar({
        evento_id: e.evento_id,
        origem: e.origem,
        ocorrido_em: e.ocorrido_em,
        ids: ids.data as Record<string, string>,
        dados: dados.data,
      });
    } catch (erro) {
      if (erro instanceof RecusaDeNegocio) return json({ erro: erro.codigo }, 422);
      log('eventos-inbox: falha ao registrar', e.evento_id, (erro as Error)?.message);
      return json({ erro: 'falha_ao_registrar' }, 500);
    }

    // Toda resposta de sucesso carrega a versao lida; no formato antigo, tambem
    // `Deprecation` e `X-Contract-Successor-Version`. E como o Finance descobre
    // sozinho que o RB-012 tem sucessora -- antes as duas respostas eram iguais.
    const resposta = (extra: Record<string, unknown> = {}) => {
      const base = json({
        ok: true,
        repetido: registro.repetido,
        comprovante_id: registro.comprovante_id,
        envio_status: registro.envio_status,
        ...extra,
      });
      for (const [k, v] of Object.entries(cabecalhosVersao)) base.headers.set(k, v);
      return base;
    };
    // Repetido com o arquivo já guardado: nada a fazer, 2xx para o Finance parar de reenviar.
    if (!registro.arquivo_pendente || !registro.comprovante_id) return resposta();

    const comprovante = dados.data.comprovante;
    try {
      const { bytes, sha256 } = await baixarComprovante(comprovante, { buscar: opts.buscar ?? fetch, agoraMs: agora() });
      const caminho = `${registro.tenant_id}/finance/${registro.pedido_id}/${e.evento_id}.${MIMES[comprovante.mime_type].ext}`;
      await opts.armazem.guardar(caminho, bytes, comprovante.mime_type);
      const anexado = await opts.banco.anexar({
        comprovante_id: registro.comprovante_id,
        caminho,
        mime: comprovante.mime_type,
        bytes: bytes.length,
        sha256,
      });
      return resposta({ arquivo_anexado: anexado });
    } catch (erro) {
      const motivo = erro instanceof FalhaArquivo ? erro.motivo : 'falha_ao_guardar';
      log('eventos-inbox: comprovante nao guardado', e.evento_id, motivo, erro instanceof FalhaArquivo ? '' : (erro as Error)?.message);
      try {
        await opts.banco.registrarFalha(registro.comprovante_id, motivo);
      } catch (e2) {
        log('eventos-inbox: falha ao registrar o motivo', e.evento_id, (e2 as Error)?.message);
      }
      return json({ erro: 'comprovante_nao_baixado', motivo }, 502);
    }
  };
}
