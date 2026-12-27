/**
 * Foto que o vendedor anexou no orcamento, no Promo Gifts. O Supply nao guarda a foto nem o
 * endereco: pede ao Gifts um endereco de 2 minutos na hora do clique, assinado pelo kit.
 * Quem pode ver sai da RLS de `pedidos_de_cotacao`: a linha e lida com o login de quem clicou.
 */
import { cabecalhosAssinados } from "../_shared/promo-tarefas/assinatura.ts";

export interface PedidoComFoto {
  gifts_item_id: string;
  revisao: number;
  foto_ref: string | null;
}

export interface Dependencias {
  /** Le o pedido com o login de quem clicou; null = nao existe ou nao pode ver. */
  lerPedido(pedidoId: string): Promise<PedidoComFoto | null>;
  /** Codigo da pessoa no Departamento Pessoal; null = acesso ainda nao ligado. */
  colaborador(): Promise<string | null>;
  /** Linha `gifts` de `evento_destinos`: a mesma rota e a mesma senha da resposta da cotacao. */
  destino(): Promise<{ url: string; segredo: string | null } | null>;
  buscar: typeof fetch;
}

export type Resposta = { status: number; corpo: { url: string } | { error: string } };

const recusa = (status: number, error: string): Resposta => ({ status, corpo: { error } });
const TEMPO_MS = 8_000;

export async function pedirFoto(pedidoId: string, d: Dependencias): Promise<Resposta> {
  const pedido = await d.lerPedido(pedidoId);
  if (!pedido) return recusa(404, "Pedido de cotação não encontrado.");
  if (!pedido.foto_ref) return recusa(404, "Este pedido não tem foto.");
  const colaborador = await d.colaborador();
  if (!colaborador) return recusa(403, "Seu acesso ainda não está ligado ao Departamento Pessoal.");
  const destino = await d.destino();
  if (!destino?.segredo) return recusa(503, "A ligação com o Promo Gifts ainda não está ativa.");

  const endereco = new URL("cotacao-foto", destino.url);
  const corpo = JSON.stringify({
    gifts_item_id: pedido.gifts_item_id,
    revisao: pedido.revisao,
    foto_ref: pedido.foto_ref,
    dp_colaborador_id: colaborador,
  });
  let resposta: Response;
  try {
    resposta = await d.buscar(endereco, {
      method: "POST",
      headers: await cabecalhosAssinados(destino.segredo, corpo),
      body: corpo,
      redirect: "error",
      signal: AbortSignal.timeout(TEMPO_MS),
    });
  } catch {
    return recusa(502, "O Promo Gifts não respondeu. Tente de novo.");
  }
  if (resposta.status === 404) return recusa(404, "A foto não está mais no orçamento.");
  const dados = resposta.ok ? await resposta.json().catch(() => null) as { url?: unknown } | null : null;
  // So um endereco do proprio Gifts chega a tela.
  const url = typeof dados?.url === "string" && URL.canParse(dados.url) ? new URL(dados.url) : null;
  if (!url || url.protocol !== "https:" || url.host !== endereco.host) {
    return recusa(502, "O Promo Gifts não entregou a foto. Tente de novo.");
  }
  return { status: 200, corpo: { url: url.href } };
}
