/**
 * Evento 22 da Matriz — receptor do `ocorrencia.aberta` (Estoki -> Supply).
 *
 * Contrato: `promo-tarefas/contratos/eventos/ocorrencia.aberta/v1`
 * (`contratos.gerado.ts:435`), dono Estoki_V2. Titulo do contrato:
 * "Divergencia no recebimento: retem o saldo do fornecedor (RN-34)".
 *   ids   = supply_pedido_compra_id, champions_item_id (+ singu_fornecedor_id, champions_pedido_id)
 *   dados = ocorrencia_id, quantidade_divergente, motivo (+ aberta_em)
 *
 * Regra de negocio: RN-34 — enquanto houver ocorrencia de fornecedor aberta na OC, a parcela do
 * saldo do fabricado (`triagem_aprovada`) fica retida; ao encerrar, `fechar_ocorrencia_fornecedor`
 * libera. Antes desta edge o evento chegava e o Supply respondia 422: o dinheiro ficava parado em
 * `pagamentos` sem nenhum registro aberto que explicasse a retencao.
 *
 * POST assinado (HMAC-SHA256, janela de 5 min) com o segredo PROMO_EVENTOS_SUPPLY — o mesmo
 * destino `supply` que o Estoki ja usa.
 */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { recusaDeEvento, recusaDeVersao, VERSAO_ENVELOPE } from './recusaDeContrato.ts';
import { json, lerPostAssinado } from '../_shared/promo-tarefas/http.ts';
import { lerEnvelope } from '../_shared/promo-tarefas/eventos.ts';
import { normalizarIds } from '../_shared/promo-tarefas/envelope.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';

export const TIPO_EVENTO = 'ocorrencia.aberta';
export const ORIGEM = 'estoki';

const instante = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'instante invalido');

/** Ids do contrato: texto no Estoki, nao uuid (o banco e que resolve a OC). */
export const IdsSchema = z.object({
  supply_pedido_compra_id: z.string().min(1),
  champions_item_id: z.string().min(1),
  singu_fornecedor_id: z.string().min(1).optional(),
  champions_pedido_id: z.string().min(1).optional(),
}).passthrough();

export const DadosSchema = z.object({
  ocorrencia_id: z.string().min(1),
  // Nulo = o Estoque ainda nao sabe quantas pecas; o campo vem sempre.
  quantidade_divergente: z.number().nullable(),
  motivo: z.string().min(1),
  aberta_em: instante.optional(),
}).passthrough();

/** Recusas de negocio do banco: 422 (reenviar nao conserta). */
export const RECUSAS = ['pedido_desconhecido', 'ocorrencia_sem_id', 'ocorrencia_sem_motivo', 'origem_invalida', 'ocorrencia_de_outra_ordem'];

export interface ResultadoOcorrencia {
  repetido: boolean;
  pedido_id: string | null;
  ocorrencia_id: string | null;
  aberta?: boolean;
  ocorrencias_abertas?: number;
  parcela_ja_liberada?: boolean;
}

export interface BancoOcorrencia {
  registrar(e: {
    evento_id: string;
    origem: string;
    ocorrido_em: string;
    ids: Record<string, string>;
    dados: Record<string, unknown>;
  }): Promise<ResultadoOcorrencia>;
}

export function criarHandlerOcorrenciaAberta(opts: {
  segredos: string[];
  banco: BancoOcorrencia;
  agoraMs?: () => number;
  logErro?: (...args: unknown[]) => void;
}): (req: Request) => Promise<Response> {
  const log = opts.logErro ?? console.error;
  return async (req) => {
    const lido = await lerPostAssinado(req, opts.segredos, opts.agoraMs?.());
    if ('resposta' in lido) return lido.resposta;
    const lidoEnvelope = lerEnvelope(lido.corpo);
    if ('erro' in lidoEnvelope) return json({ erro: lidoEnvelope.erro }, 400);
    const e = lidoEnvelope.envelope;

    if (e.tipo !== TIPO_EVENTO) return json({ erro: 'tipo_nao_suportado', tipo: e.tipo }, 422);
    if (e.versao !== VERSAO_ENVELOPE) return recusaDeVersao(TIPO_EVENTO, e.versao);
    if (e.origem !== ORIGEM || !e.ocorrido_em) return json({ erro: 'origem_invalida' }, 422);

    const ids = IdsSchema.safeParse(normalizarIds(e.ids));
    const dados = DadosSchema.safeParse(e.dados);
    if (!ids.success || !dados.success) {
      // Antes: 400 com apenas o PRIMEIRO campo errado. Agora: 422 com a lista
      // inteira, prefixada por `ids.`/`dados.` para nao confundir campos de
      // mesmo nome nos dois blocos. `erro` e `campo` seguem no corpo.
      return recusaDeEvento(TIPO_EVENTO, [
        ...(ids.success ? [] : ids.error.issues.map((i) => ({ ...i, path: ['ids', ...i.path] }))),
        ...(dados.success ? [] : dados.error.issues.map((i) => ({ ...i, path: ['dados', ...i.path] }))),
      ]);
    }

    let registro: ResultadoOcorrencia;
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
      log('eventos-inbox: falha ao registrar ocorrencia.aberta', e.evento_id, (erro as Error)?.message);
      return json({ erro: 'falha_ao_registrar' }, 500);
    }

    return json({
      ok: true,
      repetido: registro.repetido,
      pedido_id: registro.pedido_id,
      ocorrencia_id: registro.ocorrencia_id,
      aberta: registro.aberta ?? false,
      ocorrencias_abertas: registro.ocorrencias_abertas ?? 0,
      parcela_ja_liberada: registro.parcela_ja_liberada ?? false,
    });
  };
}