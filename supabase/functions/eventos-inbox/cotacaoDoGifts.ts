/**
 * Receptores de `cotacao.solicitada` e `cotacao.cancelada` v1 (Gifts): item fora do
 * catalogo que o vendedor precisa de custo (E709). Viram pedido e tarefa em Compras pela
 * migration 20270112090000; a resposta sai de `responder_pedido_de_cotacao`.
 *
 * Contrato combinado com o Gifts em 27/12/2026. `revisao` comeca em 1 e sobe a cada
 * mudanca do vendedor; revisao antiga ou repetida e aceita e nao muda nada. O aviso nao
 * traz cliente, preco de venda nem o custo que o vendedor digitou: campo a mais e
 * descartado aqui, antes de guardar.
 *
 * POST assinado (HMAC-SHA256, janela de 5 min) com PROMO_EVENTOS_SUPPLY_GIFTS.
 */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { recusaDeEvento, recusaDeVersao, VERSAO_ENVELOPE } from './recusaDeContrato.ts';
import { json, lerPostAssinado } from '../_shared/promo-tarefas/http.ts';
import { lerEnvelope } from '../_shared/promo-tarefas/eventos.ts';
import { normalizarIds } from '../_shared/promo-tarefas/envelope.ts';
import type { EventoDaCaixa } from '../_shared/tarefasDeCompras.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';

const texto = z.string().trim().min(1);
const instante = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'instante invalido');
const revisao = z.number().int().min(1);

const CONTRATOS = {
  'cotacao.solicitada': {
    ids: z.object({
      gifts_orcamento_id: texto,
      gifts_item_id: texto,
      dp_colaborador_id: texto,
      singu_fornecedor_id: texto.optional(),
    }),
    dados: z.object({
      revisao,
      orcamento_numero: texto,
      descricao: texto,
      quantidade: z.number().positive(),
      responder_ate: instante.nullish(),
      observacao: z.string().nullish(),
      foto_ref: z.string().nullish(),
      gravacao: z.object({
        tecnica: z.string().nullish(),
        local: z.string().nullish(),
        cores: z.number().int().positive().nullish(),
      }).nullish(),
    }),
  },
  'cotacao.cancelada': {
    ids: z.object({ gifts_orcamento_id: texto, gifts_item_id: texto }),
    dados: z.object({ revisao, motivo: z.enum(['item_removido', 'orcamento_perdido', 'orcamento_vencido']) }),
  },
} as const;

export type TipoDeCotacao = keyof typeof CONTRATOS;

/** Recusa de negocio do banco: 422. O despachante do Gifts tenta de novo. */
export const RECUSAS = ['pedido_desconhecido'];

export interface BancoCotacao {
  registrar(tipo: TipoDeCotacao, e: EventoDaCaixa): Promise<Record<string, unknown>>;
  /** O banco falhou: deixa o evento na lista de erros. Nao lanca. */
  anotarFalha(e: EventoDaCaixa, erro: string): Promise<void>;
}

export function criarHandlerCotacaoDoGifts(opts: {
  tipo: TipoDeCotacao;
  segredos: string[];
  banco: BancoCotacao;
  agoraMs?: () => number;
  logErro?: (...args: unknown[]) => void;
}): (req: Request) => Promise<Response> {
  const log = opts.logErro ?? console.error;
  const contrato = CONTRATOS[opts.tipo];
  return async (req) => {
    const lido = await lerPostAssinado(req, opts.segredos, opts.agoraMs?.());
    if ('resposta' in lido) return lido.resposta;
    const lidoEnvelope = lerEnvelope(lido.corpo);
    if ('erro' in lidoEnvelope) return json({ erro: lidoEnvelope.erro }, 400);
    const e = lidoEnvelope.envelope;

    if (e.tipo !== opts.tipo) return json({ erro: 'tipo_nao_suportado', tipo: e.tipo }, 422);
    if (e.versao !== VERSAO_ENVELOPE) return recusaDeVersao(opts.tipo, e.versao);
    if (e.origem !== 'gifts' || !e.ocorrido_em) return json({ erro: 'origem_invalida' }, 422);

    const ids = contrato.ids.safeParse(normalizarIds(e.ids));
    const dados = contrato.dados.safeParse(e.dados);
    if (!ids.success || !dados.success) {
      return recusaDeEvento(opts.tipo, [
        ...(ids.success ? [] : ids.error.issues.map((i) => ({ ...i, path: ['ids', ...i.path] }))),
        ...(dados.success ? [] : dados.error.issues.map((i) => ({ ...i, path: ['dados', ...i.path] }))),
      ]);
    }

    const recebido: EventoDaCaixa = {
      evento_id: e.evento_id,
      tipo: opts.tipo,
      origem: e.origem,
      ocorrido_em: e.ocorrido_em,
      ids: ids.data,
      dados: dados.data,
    };
    try {
      return json({ ok: true, ...await opts.banco.registrar(opts.tipo, recebido) });
    } catch (erro) {
      if (erro instanceof RecusaDeNegocio) return json({ erro: erro.codigo }, 422);
      log(`eventos-inbox: ${opts.tipo} nao registrada`, e.evento_id, (erro as Error)?.message);
      await opts.banco.anotarFalha(recebido, String((erro as Error)?.message ?? erro));
      return json({ erro: 'falha_ao_registrar' }, 500);
    }
  };
}
