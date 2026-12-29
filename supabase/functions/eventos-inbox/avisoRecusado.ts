/**
 * Receptor do `compra.aviso_recusado` (Finance -> Supply).
 *
 * Contrato: `promo-tarefas/contratos/eventos/compra.aviso_recusado/v1`, dono Promo_Finance_V2.
 * O Finance guarda e responde "ok" a todo aviso de Compras; quando recusa o conteudo, conta aqui.
 * Um aviso por recusa, outro se o motivo muda, outro com `resolvido_em`; vale a maior `revisao`.
 *
 * POST assinado (HMAC-SHA256, janela de 5 min) com o segredo PROMO_EVENTOS_SUPPLY, o mesmo do
 * `pagamento.efetuado`.
 */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { recusaDeEvento, recusaDeVersao, VERSAO_ENVELOPE } from './recusaDeContrato.ts';
import { json, lerPostAssinado } from '../_shared/promo-tarefas/http.ts';
import { lerEnvelope } from '../_shared/promo-tarefas/eventos.ts';
import { normalizarIds } from '../_shared/promo-tarefas/envelope.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';

export const TIPO_EVENTO = 'compra.aviso_recusado';
export const ORIGEM = 'finance';

const instante = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'instante invalido');

export const IdsSchema = z.object({
  supply_pedido_compra_id: z.string().uuid(),
  ocorrencia_id: z.string().min(1).optional(),
}).passthrough();

export const DadosSchema = z.object({
  aviso_id: z.string().uuid(),
  aviso_tipo: z.enum(['pagamento.solicitado', 'compra.encerrada', 'ocorrencia.resolvida']),
  // O codigo e do Finance e pode ganhar valor novo: a tela mostra o texto, que ja vem pronto.
  motivo: z.string().min(1),
  texto: z.string().min(1).max(300),
  recusado_em: instante,
  revisao: z.number().int().min(1),
  resolvido_em: instante.nullish(),
  resolvido_por_aviso_id: z.string().uuid().nullish(),
}).passthrough();

/** Recusas de negocio do banco: 422 (reenviar nao conserta). */
export const RECUSAS = ['pedido_desconhecido', 'origem_invalida'];

export interface ResultadoRecusa {
  repetido: boolean;
  pedido_id: string | null;
  aberto: boolean;
}

export interface BancoRecusa {
  registrar(e: {
    evento_id: string;
    origem: string;
    ocorrido_em: string;
    ids: Record<string, string>;
    dados: Record<string, unknown>;
  }): Promise<ResultadoRecusa>;
}

export function criarHandlerAvisoRecusado(opts: {
  segredos: string[];
  banco: BancoRecusa;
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
      return recusaDeEvento(TIPO_EVENTO, [
        ...(ids.success ? [] : ids.error.issues.map((i) => ({ ...i, path: ['ids', ...i.path] }))),
        ...(dados.success ? [] : dados.error.issues.map((i) => ({ ...i, path: ['dados', ...i.path] }))),
      ]);
    }

    try {
      const registro = await opts.banco.registrar({
        evento_id: e.evento_id,
        origem: e.origem,
        ocorrido_em: e.ocorrido_em,
        ids: ids.data as Record<string, string>,
        dados: dados.data,
      });
      return json({ ok: true, repetido: registro.repetido, pedido_id: registro.pedido_id, aberto: registro.aberto });
    } catch (erro) {
      if (erro instanceof RecusaDeNegocio) return json({ erro: erro.codigo }, 422);
      log('eventos-inbox: falha ao registrar compra.aviso_recusado', e.evento_id, (erro as Error)?.message);
      return json({ erro: 'falha_ao_registrar' }, 500);
    }
  };
}
