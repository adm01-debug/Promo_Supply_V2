/**
 * Evento 22 da Matriz — receptor do `triagem.ok` (Estoki -> Supply).
 *
 * Contrato: `promo-tarefas/contratos/eventos/triagem.ok/v1` (`contratos.gerado.ts:452`),
 * dono Estoki_V2. O produtor e a RPC `publicar_triagem_ok` do Estoki (SECURITY DEFINER):
 *   ids   = supply_pedido_compra_id, champions_pedido_id, champions_item_id (+ singu_fornecedor_id)
 *   dados = resultado, liberacao ('total' | 'parcial'), quantidade_aprovada, quantidade_recebida,
 *           quantidade_reprovada, lote, estoki_triagem_id, ... e aprovado_em
 *
 * Regra de negocio: RN-21 / DD-48 — o saldo do fabricado (50%) so depois da triagem aprovada.
 * Este handler entrega o fato ao banco (`registrar_triagem_ok`), que registra a triagem na OC e
 * libera a parcela do saldo quando a liberacao e total.
 *
 * POST assinado (HMAC-SHA256, janela de 5 min) com o segredo PROMO_EVENTOS_SUPPLY — o mesmo
 * POST assinado (HMAC-SHA256, janela de 5 min) com o segredo do ESTOKI
 * (`PROMO_EVENTOS_SUPPLY_ESTOKI`), separado do segredo do Finance
 * (`PROMO_EVENTOS_SUPPLY`): com um segredo so, quem assinava `pagamento.efetuado` tambem
 * conseguia assinar `triagem.ok`. A origem nao vem do corpo: e a constante ORIGEM,
 * derivada de qual chave validou a assinatura. Nada e baixado aqui (sem arquivo no evento).
 */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { recusaDeEvento, recusaDeVersao, VERSAO_ENVELOPE } from './recusaDeContrato.ts';
import { json, lerPostAssinado } from '../_shared/promo-tarefas/http.ts';
import { lerEnvelope } from '../_shared/promo-tarefas/eventos.ts';
import { normalizarIds } from '../_shared/promo-tarefas/envelope.ts';
import { RecusaDeNegocio } from './pagamentoEfetuado.ts';

export const TIPO_EVENTO = 'triagem.ok';
export const ORIGEM = 'estoki';

const instante = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'instante invalido');

/** Ids do contrato: texto no Estoki (`lotes.supply_pedido_compra_id` e text), nao uuid. */
export const IdsSchema = z.object({
  supply_pedido_compra_id: z.string().min(1),
  champions_pedido_id: z.string().min(1),
  champions_item_id: z.string().min(1),
  singu_fornecedor_id: z.string().min(1).optional(),
}).passthrough();

export const DadosSchema = z.object({
  aprovado_em: instante,
  quantidade_aprovada: z.number().positive(),
  // Obrigatorios: ausentes o banco recusa (`triagem_incompleta`). Deixar opcional aqui
  // fazia um evento minimo virar liberacao total e quantidade recebida = aprovada.
  quantidade_recebida: z.number().min(0),
  liberacao: z.enum(['total', 'parcial']),
  lote: z.string().min(1).optional(),
}).passthrough();

/** Recusas de negocio do banco: 422 (reenviar nao conserta). */
export const RECUSAS = ['pedido_desconhecido', 'triagem_de_outro_item', 'triagem_sem_aprovacao', 'origem_invalida'];

export interface ResultadoTriagem {
  repetido: boolean;
  pedido_id: string | null;
  status: string | null;
  liberacao?: string;
  parcelas_liberadas: number;
}

export interface BancoTriagem {
  registrar(e: {
    evento_id: string;
    origem: string;
    ocorrido_em: string;
    ids: Record<string, string>;
    dados: Record<string, unknown>;
  }): Promise<ResultadoTriagem>;
}

export function criarHandlerTriagemOk(opts: {
  segredos: string[];
  banco: BancoTriagem;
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
    // A assinatura ja provou quem mandou (o handler so recebe o segredo do Estoki), entao a
    // origem gravada e a constante. `origem` no corpo e so sinal: divergente = 422.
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

    let registro: ResultadoTriagem;
    try {
      registro = await opts.banco.registrar({
        evento_id: e.evento_id,
        origem: ORIGEM,
        ocorrido_em: e.ocorrido_em,
        ids: ids.data as Record<string, string>,
        dados: dados.data,
      });
    } catch (erro) {
      if (erro instanceof RecusaDeNegocio) return json({ erro: erro.codigo }, 422);
      log('eventos-inbox: falha ao registrar triagem.ok', e.evento_id, (erro as Error)?.message);
      return json({ erro: 'falha_ao_registrar' }, 500);
    }

    return json({
      ok: true,
      repetido: registro.repetido,
      pedido_id: registro.pedido_id,
      status: registro.status,
      liberacao: registro.liberacao ?? null,
      parcelas_liberadas: registro.parcelas_liberadas,
    });
  };
}