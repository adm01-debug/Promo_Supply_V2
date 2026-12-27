/**
 * Entrada das regras R-16 (cotar e comprar o item do pedido, 8 h uteis) e R-17
 * (liberar a compra do fabricado) no quadro Compras.
 *
 * As regras e o quadro estao no banco desde a E076, mas nenhuma porta entregava
 * `pedido.criado` nem `os.fechada` ao motor: a `eventos-inbox` respondia
 * `tipo_nao_suportado` e a `receive-os-sync` so abria a solicitacao. As duas passam
 * por aqui. Se o mesmo item chegar pelas duas, o motor nao duplica: a chave e o
 * item (ou a O.S.), nao o evento.
 */

export type TipoDeCompras = "pedido.criado" | "os.fechada";

export interface EventoDeCompras {
  evento_id: string;
  tipo: TipoDeCompras;
  origem: string;
  dados: Record<string, unknown>;
}

/** Por que um evento valido nao gerou tarefa. */
export type SemTarefa = "gravacao_interna" | "aguarda_os" | "sem_regra_ativa";

export interface ResultadoTarefa {
  repetido: boolean;
  criadas: number;
  motivo?: SemTarefa;
}

interface ClienteRpc {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

/** Entrega o evento ao motor. Lanca se ele falhou: quem chama decide se reenvia. */
export async function gerarTarefaDeCompras(cliente: ClienteRpc, e: EventoDeCompras): Promise<ResultadoTarefa> {
  const { data, error } = await cliente.rpc("supply_processar_evento_tarefas", {
    p_evento_id: e.evento_id,
    p_tipo: e.tipo,
    p_origem: e.origem,
    p_dados: e.dados,
  });
  if (error) throw new Error(error.message);
  // A funcao do banco nao lanca: devolve `erro` para nao desfazer o evento de quem a chamou.
  const r = (data ?? {}) as { erro?: string; repetido?: boolean; sem_tratador?: boolean; criadas?: unknown[] };
  if (r.erro) throw new Error(r.erro);
  // Regra desligada no banco e escolha de quem administra o quadro, nao falha: recusar
  // faria o emissor repetir para sempre. O motor deixa o evento em `tarefa_inbox`.
  if (r.sem_tratador) return { repetido: false, criadas: 0, motivo: "sem_regra_ativa" };
  return { repetido: r.repetido === true, criadas: r.criadas?.length ?? 0 };
}

/** Uuid estavel a partir de um texto: a mesma entrega sempre vira o mesmo evento. */
export async function eventoIdDe(chave: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave))).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x80;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
