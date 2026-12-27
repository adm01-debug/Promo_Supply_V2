/**
 * Receptores de `pedido.criado` (Champions) e `os.fechada` (Promo Design): viram
 * tarefa no quadro Compras (regras R-16 e R-17). Contratos v1 em
 * `_shared/promo-tarefas/contratos.gerado.ts`.
 *
 * POST assinado (HMAC-SHA256, janela de 5 min). Falha do motor responde 500: o
 * despachante do emissor tenta de novo, e o reenvio nao duplica.
 */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { recusaDeEvento, recusaDeVersao, VERSAO_ENVELOPE } from './recusaDeContrato.ts';
import { json, lerPostAssinado } from '../_shared/promo-tarefas/http.ts';
import { lerEnvelope } from '../_shared/promo-tarefas/eventos.ts';
import { normalizarIds } from '../_shared/promo-tarefas/envelope.ts';
import type { EventoDeCompras, ResultadoTarefa, TipoDeCompras } from '../_shared/tarefasDeCompras.ts';

const texto = z.string().trim().min(1);

const CONTRATOS = {
  'pedido.criado': {
    origem: 'champions',
    ids: z.object({ champions_pedido_id: texto, champions_item_id: texto }).passthrough(),
    dados: z.object({ numero: texto, item: z.object({ quantidade: z.number().positive() }).passthrough() }).passthrough(),
  },
  'os.fechada': {
    origem: 'design',
    ids: z.object({ design_os_id: texto, champions_pedido_id: texto, champions_item_id: texto }).passthrough(),
    dados: z.object({ pedido_numero: texto.optional() }).passthrough(),
  },
} as const;

export interface BancoDeCompras {
  /** Guarda o evento e gera a tarefa. Lanca quando a tarefa nao saiu. */
  registrar(e: EventoDeCompras & { ocorrido_em: string; ids: Record<string, string> }): Promise<ResultadoTarefa>;
}

export function criarHandlerTarefaDeCompras(opts: {
  tipo: TipoDeCompras;
  segredos: string[];
  banco: BancoDeCompras;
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
    if (e.origem !== contrato.origem || !e.ocorrido_em) return json({ erro: 'origem_invalida' }, 422);

    const ids = contrato.ids.safeParse(normalizarIds(e.ids));
    const dados = contrato.dados.safeParse(e.dados);
    if (!ids.success || !dados.success) {
      return recusaDeEvento(opts.tipo, [
        ...(ids.success ? [] : ids.error.issues.map((i) => ({ ...i, path: ['ids', ...i.path] }))),
        ...(dados.success ? [] : dados.error.issues.map((i) => ({ ...i, path: ['dados', ...i.path] }))),
      ]);
    }

    // O contrato da O.S. nao traz o numero dela: sem isto o titulo da tarefa sairia
    // com o id interno, que ninguem reconhece.
    const numeroDoPedido = (dados.data as { pedido_numero?: string }).pedido_numero;
    const os = opts.tipo === 'os.fechada' && numeroDoPedido ? { os: `do pedido ${numeroDoPedido}` } : {};
    try {
      const r = await opts.banco.registrar({
        evento_id: e.evento_id,
        tipo: opts.tipo,
        origem: e.origem,
        ocorrido_em: e.ocorrido_em,
        ids: ids.data as Record<string, string>,
        dados: { ...ids.data, ...os, ...dados.data },
      });
      return json({ ok: true, repetido: r.repetido, tarefas_criadas: r.criadas });
    } catch (erro) {
      log(`eventos-inbox: ${opts.tipo} nao gerou tarefa`, e.evento_id, (erro as Error)?.message);
      return json({ erro: 'falha_ao_registrar' }, 500);
    }
  };
}
