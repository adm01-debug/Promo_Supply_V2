/**
 * Receptor do `pedido.prazo_iniciado` (contrato v1, dono Promo_Champions_V2.1).
 *
 * Para que serve aqui: o Champions formalizou a data de entrega prometida ao
 * cliente final. Sem ela o Supply nao tinha `pedidos.data_previsao` preenchido e
 * nenhum indicador de atraso da OC funcionava (alerta, mapa de risco, SLA do
 * fornecedor). Este handler entrega o fato ao banco
 * (`registrar_prazo_prometido`), que grava a data na OC.
 *
 * Envelope v1 do kit: ids.champions_pedido_id (obrigatorio no contrato) e os
 * dados do prazo. O Supply so acha a OC pelo `supply_pedido_compra_id` — quando
 * ele nao vem (o Champions ainda nao o conhece na formalizacao), a resposta e
 * 422 `pedido_desconhecido` e o fato fica registrado na origem: o Supply nao
 * inventa pedido para o prazo.
 *
 * POST assinado (HMAC-SHA256, janela de 5 min), mesmo segredo PROMO_EVENTOS_SUPPLY.
 */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { recusaDeEvento, recusaDeVersao, VERSAO_ENVELOPE } from './recusaDeContrato.ts';
import { json, lerPostAssinado } from '../_shared/promo-tarefas/http.ts';
import { lerEnvelope } from '../_shared/promo-tarefas/eventos.ts';
import { normalizarIds } from '../_shared/promo-tarefas/envelope.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';

export const TIPO_EVENTO = 'pedido.prazo_iniciado';
export const ORIGEM_ESPERADA = 'champions';

const instante = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'instante invalido');

/** Ids no mesmo formato do contrato: texto (o Champions manda o id como veio). */
export const IdsSchema = z.object({
  supply_pedido_compra_id: z.string().min(1).optional(),
  champions_pedido_id: z.string().min(1),
  gifts_orcamento_id: z.string().min(1).optional(),
  champions_prazo_avaliacao_id: z.string().min(1).optional(),
}).passthrough();

export const DadosSchema = z.object({
  contagem_iniciada_em: instante,
  entrega_prometida_ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  despacho_limite_sugerido: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  prioridade: z.enum(['normal', 'prioridade', 'urgente']),
  dias_uteis_prometidos: z.number().int().min(0).optional(),
}).passthrough();

/** Recusas de negocio do banco: 422 (reenviar nao conserta). */
export const RECUSAS = ['pedido_desconhecido', 'prazo_invalido', 'origem_invalida'];

export interface ResultadoPrazo {
  repetido: boolean;
  pedido_id: string | null;
  data_previsao?: string | null;
  despacho_limite_sugerido?: string | null;
  prioridade?: string | null;
}

export interface BancoPrazo {
  registrar(e: {
    evento_id: string;
    origem: string;
    ocorrido_em: string;
    ids: Record<string, string>;
    dados: Record<string, unknown>;
  }): Promise<ResultadoPrazo>;
}

/**
 * A origem do envelope pode vir como `champions` ou `promo_champions` (o mesmo
 * sistema assina assim em outros eventos); qualquer outra e recusada, para
 * ninguem movimentar prazo de pedido alheio.
 */
export function origemEhChampions(origem: string): boolean {
  const normalizada = origem.toLowerCase().replace(/[^a-z0-9]/g, '');
  return normalizada.startsWith('champions') || normalizada.startsWith('promochampions');
}

export function criarHandlerPrazoIniciado(opts: {
  segredos: string[];
  banco: BancoPrazo;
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
    if (!e.origem || !origemEhChampions(e.origem) || !e.ocorrido_em) {
      return json({ erro: 'origem_invalida' }, 422);
    }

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

    let registro: ResultadoPrazo;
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
      log('eventos-inbox: falha ao registrar pedido.prazo_iniciado', e.evento_id, (erro as Error)?.message);
      return json({ erro: 'falha_ao_registrar' }, 500);
    }

    return json({
      ok: true,
      repetido: registro.repetido,
      pedido_id: registro.pedido_id,
      data_previsao: registro.data_previsao ?? null,
      despacho_limite_sugerido: registro.despacho_limite_sugerido ?? null,
      prioridade: registro.prioridade ?? null,
    });
  };
}
