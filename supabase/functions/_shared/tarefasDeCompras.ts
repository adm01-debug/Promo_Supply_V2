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

<<<<<<< HEAD
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

=======
>>>>>>> origin/main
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

<<<<<<< HEAD
/**
 * Item que a origem nao diz se e gravado: vira tarefa assim mesmo, com este aviso no
 * titulo. Fabricado com gravacao so se compra depois da arte; calar deixaria Compras sem
 * saber do pedido.
 */
export const comAvisoDeGravacao = (descricao: string) => `${descricao} - conferir se tem gravação`;

export interface EventoDaCaixa {
  evento_id: string;
  tipo: string;
  origem: string;
  ocorrido_em?: string;
  ids?: Record<string, string>;
  dados: Record<string, unknown>;
}

/** Guarda o evento ja tratado e fecha o erro que ele tinha em aberto, se tinha. */
export async function guardarTratado(cliente: SupabaseClient, e: EventoDaCaixa, motivo: string | null): Promise<void> {
  const carimbo = { processado_em: new Date().toISOString(), motivo };
  await inserirNaCaixa(cliente, e, carimbo);
  await fecharErro(cliente, e.evento_id, carimbo);
}

/** Fecha o erro em aberto do evento; sem erro anterior, nao muda nada. */
export async function fecharErro(
  cliente: SupabaseClient,
  evento_id: string,
  carimbo: { processado_em: string; motivo: string | null } = { processado_em: new Date().toISOString(), motivo: null },
): Promise<void> {
  const caixa = await cliente.from("evento_inbox").update(carimbo).eq("evento_id", evento_id).is("processado_em", null);
  if (caixa.error) throw new Error(caixa.error.message);
  const erros = await cliente.from("evento_inbox_erros").update({ resolvido_em: carimbo.processado_em })
    .eq("evento_id", evento_id).is("resolvido_em", null);
  if (erros.error) throw new Error(erros.error.message);
}

/**
 * O motor falhou: o evento fica pendente na `evento_inbox` e aparece em
 * `evento_inbox_erros`, a lista que `evento_fila_motivos` mostra. Nao lanca: quem chama
 * ainda precisa devolver o erro original ao emissor.
 */
export async function anotarFalha(cliente: SupabaseClient, e: EventoDaCaixa, erro: string): Promise<void> {
  try {
    const agora = new Date().toISOString();
    // Entra carimbado e so depois vira pendente: o gatilho da tabela entrega ao motor
    // toda linha nova sem carimbo, com os dados crus.
    await inserirNaCaixa(cliente, e, { processado_em: agora, motivo: MOTOR_FALHOU });
    const pendente = await cliente.from("evento_inbox").update({ processado_em: null })
      .eq("evento_id", e.evento_id).eq("motivo", MOTOR_FALHOU);
    if (pendente.error) throw new Error(pendente.error.message);
    const antes = await cliente.from("evento_inbox_erros").select("tentativas").eq("evento_id", e.evento_id).maybeSingle();
    if (antes.error) throw new Error(antes.error.message);
    const { error } = await cliente.from("evento_inbox_erros").upsert({
      evento_id: e.evento_id,
      tipo: e.tipo,
      erro: erro.slice(0, 2000),
      tentativas: (antes.data?.tentativas ?? 0) + 1,
      ultimo_em: agora,
      resolvido_em: null,
    }, { onConflict: "evento_id" });
    if (error) throw new Error(error.message);
  } catch (falha) {
    console.error("tarefa de Compras: a falha nao foi anotada", e.evento_id, (falha as Error)?.message);
  }
}

const MOTOR_FALHOU = "motor_falhou";

async function inserirNaCaixa(
  cliente: SupabaseClient,
  e: EventoDaCaixa,
  carimbo: { processado_em: string; motivo: string | null },
): Promise<void> {
  const { error } = await cliente.from("evento_inbox").upsert({
    evento_id: e.evento_id,
    tipo: e.tipo,
    origem: e.origem,
    ocorrido_em: e.ocorrido_em ?? carimbo.processado_em,
    ids: e.ids ?? {},
    dados: e.dados,
    ...carimbo,
  }, { onConflict: "evento_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

=======
>>>>>>> origin/main
/** Uuid estavel a partir de um texto: a mesma entrega sempre vira o mesmo evento. */
export async function eventoIdDe(chave: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave))).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x80;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
