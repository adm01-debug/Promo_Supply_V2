/**
 * Receptores que viram tarefa no quadro Compras (regras R-16 e R-17):
 *
<<<<<<< HEAD
 *  - `pedido.formalizado` v2 (Champions): o principal. Uma tarefa por item que se compra
 *    ja; so o fabricado com gravacao espera a O.S. fechada;
 *  - `pedido.criado` v1 (Champions): reserva, descontinuado no contrato desde 26/12/2026.
 *    Nao diz se o item e liso ou fabricado;
=======
 *  - `pedido.formalizado` v2 (Champions): o principal. Uma tarefa por item liso; o
 *    fabricado espera a O.S. fechada;
 *  - `pedido.criado` v1 (Champions): reserva, descontinuado no contrato desde 26/12/2026;
>>>>>>> origin/main
 *  - `os.fechada` v1 (Promo Design): libera a compra do fabricado. Gravacao interna e
 *    feita no Fast e nao tem o que comprar.
 *
 * A R-16 do banco escuta `pedido.criado`, entao o pedido formalizado e entregue ao
 * motor item a item com esse tipo. A chave da tarefa e o item: os dois eventos do mesmo
 * pedido geram uma tarefa so. Quando a R-16 passar a escutar `pedido.formalizado` no
 * banco, tirar este desdobramento na mesma entrega.
 *
 * POST assinado (HMAC-SHA256, janela de 5 min). Falha do motor responde 500: o
 * despachante do emissor tenta de novo, e o reenvio nao duplica.
 */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { recusaDeEvento, recusaDeVersao } from './recusaDeContrato.ts';
import { json, lerPostAssinado } from '../_shared/promo-tarefas/http.ts';
import { lerEnvelope } from '../_shared/promo-tarefas/eventos.ts';
import { normalizarIds } from '../_shared/promo-tarefas/envelope.ts';
import {
<<<<<<< HEAD
  comAvisoDeGravacao,
=======
>>>>>>> origin/main
  eventoIdDe,
  type EventoDeCompras,
  type ResultadoTarefa,
  type SemTarefa,
  type TipoDeCompras,
} from '../_shared/tarefasDeCompras.ts';

const texto = z.string().trim().min(1);

const itemDoPedido = z.object({
  champions_item_id: texto,
  nome: texto,
  fornecimento: z.enum(['liso', 'fabricado']),
  quantidade: z.number().nonnegative(),
<<<<<<< HEAD
  personalizacoes: z.array(z.unknown()).nullish(),
  gravacao_externa: z.boolean().nullish(),
=======
>>>>>>> origin/main
}).passthrough();

const CONTRATOS = {
  'pedido.formalizado': {
    versao: 2,
    origem: 'champions',
    ids: z.object({ champions_pedido_id: texto }).passthrough(),
    dados: z.object({ numero: texto, itens: z.array(itemDoPedido).min(1) }).passthrough(),
  },
  'pedido.criado': {
    versao: 1,
    origem: 'champions',
    ids: z.object({ champions_pedido_id: texto, champions_item_id: texto }).passthrough(),
    dados: z.object({ numero: texto, item: z.object({ quantidade: z.number().positive() }).passthrough() }).passthrough(),
  },
  'os.fechada': {
    versao: 1,
    origem: 'design',
    ids: z.object({ design_os_id: texto, champions_pedido_id: texto, champions_item_id: texto }).passthrough(),
    dados: z.object({ pedido_numero: texto.optional(), execucao: z.enum(['interna', 'externa']).optional() }).passthrough(),
  },
} as const;

export type TipoRecebido = keyof typeof CONTRATOS;

export interface EventoRecebido {
  evento_id: string;
  tipo: TipoRecebido;
  origem: string;
  ocorrido_em: string;
  ids: Record<string, string>;
  dados: Record<string, unknown>;
}

export interface BancoDeCompras {
  /** Entrega o evento ao motor. Lanca quando a tarefa nao saiu. */
  gerar(e: EventoDeCompras): Promise<ResultadoTarefa>;
  /** Guarda o evento ja tratado, com o motivo quando nao virou tarefa. */
  guardar(e: EventoRecebido, motivo: SemTarefa | null): Promise<void>;
<<<<<<< HEAD
  /** O motor falhou: deixa o evento na lista de erros. Nao lanca. */
  anotarFalha(e: EventoRecebido, erro: string): Promise<void>;
=======
>>>>>>> origin/main
}

/** O que o motor recebe: um evento por tarefa a gerar, ou o motivo de nao haver nenhuma. */
async function tarefasDo(e: EventoRecebido): Promise<EventoDeCompras[] | SemTarefa> {
  const um = (tipo: TipoDeCompras, extra: Record<string, unknown>): EventoDeCompras[] => [
    { evento_id: e.evento_id, tipo, origem: e.origem, dados: { ...e.ids, ...e.dados, ...extra } },
  ];

  if (e.tipo === 'os.fechada') {
    if (e.dados.execucao === 'interna') return 'gravacao_interna';
    // O contrato nao traz o numero da O.S.: sem isto o titulo sairia com o id interno.
    return um('os.fechada', e.dados.pedido_numero ? { os: `do pedido ${e.dados.pedido_numero}` } : {});
  }

  if (e.tipo === 'pedido.criado') {
    const item = e.dados.item as Record<string, unknown>;
<<<<<<< HEAD
    // O contrato so traz o codigo do produto no Gifts, que o comprador nao reconhece.
    const nome = [item.descricao, item.nome].find((v) => typeof v === 'string' && v.trim()) ?? `item do pedido ${e.dados.numero}`;
    return um('pedido.criado', { item: { ...item, descricao: comAvisoDeGravacao(String(nome)) } });
  }

  const comprarJa = (e.dados.itens as z.infer<typeof itemDoPedido>[]).filter((i) =>
    i.quantidade > 0 && !(i.fornecimento === 'fabricado' && (i.personalizacoes?.length || i.gravacao_externa))
  );
  if (comprarJa.length === 0) return 'aguarda_os';
  return await Promise.all(comprarJa.map(async (i) => ({
=======
    const temNome = [item.descricao, item.nome].some((v) => typeof v === 'string' && v.trim());
    // O contrato so traz o codigo do produto no Gifts, que o comprador nao reconhece.
    return um('pedido.criado', temNome ? {} : { item: { ...item, descricao: `item do pedido ${e.dados.numero}` } });
  }

  const lisos = (e.dados.itens as z.infer<typeof itemDoPedido>[]).filter((i) => i.fornecimento === 'liso' && i.quantidade > 0);
  if (lisos.length === 0) return 'aguarda_os';
  return await Promise.all(lisos.map(async (i) => ({
>>>>>>> origin/main
    evento_id: await eventoIdDe(`${e.evento_id}:${i.champions_item_id}`),
    tipo: 'pedido.criado' as const,
    origem: e.origem,
    // So o que a compra usa: preco de venda e dados do cliente ficam de fora da tarefa.
    dados: {
      champions_pedido_id: e.ids.champions_pedido_id,
      champions_item_id: i.champions_item_id,
      numero: e.dados.numero,
<<<<<<< HEAD
      // Fabricado sem gravacao no evento: o Champions omite tanto quando nao ha quanto
      // quando ninguem preencheu.
      item: { descricao: i.fornecimento === 'fabricado' ? comAvisoDeGravacao(i.nome) : i.nome, sku: i.sku, cor: i.cor, tamanho: i.tamanho, quantidade: i.quantidade },
=======
      item: { descricao: i.nome, sku: i.sku, cor: i.cor, tamanho: i.tamanho, quantidade: i.quantidade },
>>>>>>> origin/main
    },
  })));
}

export function criarHandlerTarefaDeCompras(opts: {
  tipo: TipoRecebido;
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
    if (e.versao !== contrato.versao) return recusaDeVersao(opts.tipo, e.versao, contrato.versao);
    if (e.origem !== contrato.origem || !e.ocorrido_em) return json({ erro: 'origem_invalida' }, 422);

    const ids = contrato.ids.safeParse(normalizarIds(e.ids));
    const dados = contrato.dados.safeParse(e.dados);
    if (!ids.success || !dados.success) {
      return recusaDeEvento(opts.tipo, [
        ...(ids.success ? [] : ids.error.issues.map((i) => ({ ...i, path: ['ids', ...i.path] }))),
        ...(dados.success ? [] : dados.error.issues.map((i) => ({ ...i, path: ['dados', ...i.path] }))),
      ], contrato.versao);
    }

    const recebido: EventoRecebido = {
      evento_id: e.evento_id,
      tipo: opts.tipo,
      origem: e.origem,
      ocorrido_em: e.ocorrido_em,
      ids: ids.data as Record<string, string>,
      dados: dados.data,
    };
    try {
      const tarefas = await tarefasDo(recebido);
      let criadas = 0;
      let repetido = true;
      let motivo: SemTarefa | null = null;
      if (typeof tarefas === 'string') {
        motivo = tarefas;
        repetido = false;
      } else {
        for (const t of tarefas) {
          const r = await opts.banco.gerar(t);
          criadas += r.criadas;
          repetido &&= r.repetido;
          motivo ??= r.motivo ?? null;
        }
      }
      // Guardar vem depois de gerar: o gatilho da `evento_inbox` entrega ao motor toda
      // linha nova ainda nao carimbada, com os dados crus e sem as excecoes acima.
      await opts.banco.guardar(recebido, motivo);
      return json({ ok: true, repetido, tarefas_criadas: criadas, ...(motivo ? { motivo } : {}) });
    } catch (erro) {
      log(`eventos-inbox: ${opts.tipo} nao gerou tarefa`, e.evento_id, (erro as Error)?.message);
<<<<<<< HEAD
      await opts.banco.anotarFalha(recebido, String((erro as Error)?.message ?? erro));
=======
>>>>>>> origin/main
      return json({ erro: 'falha_ao_registrar' }, 500);
    }
  };
}
