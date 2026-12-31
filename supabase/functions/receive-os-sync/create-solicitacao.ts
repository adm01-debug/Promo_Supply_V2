import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  buildSolicitacaoDraft,
  type CompraDoItem,
  decidirCompra,
  itemDoPedido,
  type OsPayload,
  type PapelCompra,
  toInsertRow,
  validateOsPayload,
} from "./mapping.ts";

export interface SolicitacaoDaEntrega {
  id: string;
  numero: string;
  /** Ja havia solicitacao para este item: nada foi criado. */
  ja_existia: boolean;
  /** Quem compra precisa saber que a O.S. nao abriu solicitacao nova. */
  avisar: boolean;
}

const COLUNAS_DA_COMPRA = "id, numero, papel_compra, grupo_producao, origem_sistema, external_ref, personalizacao";

/**
 * As solicitacoes que o item do pedido ja tem. `external_ref` igual ao item e o formato
 * anterior a 13/12/2026, quando `champions_item_id` ainda nao era gravado.
 */
async function comprasDoItem(admin: SupabaseClient, itemId: string): Promise<CompraDoItem[]> {
  const { data, error } = await admin
    .from("solicitacoes")
    .select(COLUNAS_DA_COMPRA)
    .or(`champions_item_id.eq.${itemId},external_ref.eq.${itemId}`)
    .order("created_at", { ascending: true });
  // Sem esta leitura nao da para saber se ja foi comprado: para aqui, e a origem tenta de novo.
  if (error) throw new Error(`compras do item: ${error.message}`);
  return (data ?? []) as CompraDoItem[];
}

/**
 * Cria a solicitacao, ou devolve a que o item ja tem. Devolve o id e o numero, ou lanca
 * para o chamador decidir o status da resposta.
 */
export async function createSolicitacao(
  admin: SupabaseClient,
  payload: OsPayload,
  tenantId: string,
  solicitanteId: string | null = null,
  solicitanteNome: string | null = null,
): Promise<SolicitacaoDaEntrega> {
  validateOsPayload(payload);
  // O numero NAO e' gerado aqui: quem preenche e' o trigger BEFORE INSERT
  // trg_assign_numero_solicitacao, dentro da transacao do INSERT. Antes, o
  // generate_sequential_number por RPC soltava o advisory lock no fim da
  // transacao do RPC e duas entregas simultaneas pegavam o mesmo numero.
  // O retry abaixo e' rede de seguranca para colisao residual (tela gravando
  // numero por fora enquanto a entrega acontece).
  const MAX_TENTATIVAS_NUMERO = 5;
  // Preenchido so quando o banco ainda nao tem o trigger (migration pendente).
  let numeroDeReserva: string | null = null;
  // A edge function sobe pelo deploy automatico; a migration do grupo de
  // producao e a quantidade a comprar (20261221130000) vai pelo caminho da PR.
  // Entre um e outro o INSERT falharia com coluna inexistente e a entrega do
  // pedido pararia. Depois de um 42703 nessas colunas, a entrega segue sem
  // elas e a solicitacao nasce como antes.
  let semGrupoProducao = false;
  // A edge function sobe pelo deploy automatico; as colunas de vendedor e
  // personalizacao estruturada (RB-071, migration 20261228120000) vao pelo
  // caminho da PR. Entre um e outro o INSERT falharia com coluna inexistente e
  // a entrega do pedido pararia; depois de um 42703/PGRST204 nessas colunas a
  // entrega segue sem elas e a solicitacao nasce como antes.
  let semColunasNovas = false;
  // PGRST204 tambem aparece quando o PostgREST so esta com o cache de schema
  // atrasado (a coluna ja existe no banco). Esperar e reenviar com os campos
  // antes de gravar sem eles; gravar sem e registrar a resposta como processada
  // jogaria vendedor/personalizacao fora para sempre.
  const ESPERAS_CACHE_MS = [200, 400, 800];
  let esperasCache = 0;

  // Vendedor e Design pedem o mesmo item: decide antes de gravar, e de novo se o outro
  // gravar no meio do caminho (o indice unico recusa, e a volta cai aqui).
  const itemId = itemDoPedido(payload);
  let papel: PapelCompra = "principal";
  const decidir = async (): Promise<SolicitacaoDaEntrega | null> => {
    if (!itemId) return null;
    const decisao = decidirCompra(payload, await comprasDoItem(admin, itemId));
    if (decisao.acao === "devolver") {
      const { id, numero } = decisao.compra;
      return { id, numero, ja_existia: true, avisar: decisao.avisar };
    }
    if (decisao.acao === "ceder_principal") {
      const { error } = await admin
        .from("solicitacoes")
        .update({ papel_compra: "gravacao" })
        .eq("id", decisao.compra.id)
        .eq("papel_compra", "principal");
      if (error) throw new Error(`papel da compra: ${error.message}`);
      papel = "principal";
      return null;
    }
    papel = decisao.papel;
    return null;
  };
  const jaExiste = await decidir();
  if (jaExiste) return jaExiste;

  for (let tentativa = 1; ; tentativa += 1) {
    const draft = buildSolicitacaoDraft(payload, {
      numero: numeroDeReserva,
      tenantId,
      solicitanteId,
      solicitanteNome,
      papel,
    });
    const linha = toInsertRow(draft);
    if (semGrupoProducao) {
      delete linha.grupo_producao;
      delete linha.grupo_material;
    }
    if (semColunasNovas) {
      delete linha.vendedor_nome;
      delete linha.vendedor_email;
      delete linha.personalizacao;
    }

    const { data, error } = await admin
      .from("solicitacoes")
      .insert(linha)
      .select("id, numero")
      .single();

    if (!error) {
      return { id: data.id as string, numero: data.numero as string, ja_existia: false, avisar: false };
    }

    // A outra origem gravou este item entre a leitura e o insert.
    if (error.code === "23505" && /uq_solicitacoes_item_papel/.test(error.message)) {
      const agora = await decidir();
      if (agora) return agora;
      if (tentativa < MAX_TENTATIVAS_NUMERO) continue;
    }

    // 23502 = numero NOT NULL violado -> o trigger do banco nao existe ainda.
    // Gera pelo RPC e tenta de novo, para a entrega funcionar com ou sem a
    // migration aplicada.
    if (
      error.code === "23502" && /numero/.test(error.message) &&
      numeroDeReserva === null
    ) {
      const { data: gerado, error: erroNumero } = await admin.rpc(
        "generate_sequential_number",
        { prefix: "SOL", table_name: "solicitacoes" },
      );
      if (erroNumero) throw new Error(`numero: ${erroNumero.message}`);
      numeroDeReserva = String(gerado);
      continue;
    }

    // 42703 (coluna nao existe) e PGRST204 (schema cache do PostgREST
    // desatualizado): grupo de producao ainda nao chegou ao banco.
    // Reenvia sem os campos uma vez, para a entrega nao parar.
    if (
      (error.code === "42703" || error.code === "PGRST204") &&
      /grupo_producao|grupo_material/.test(error.message) && !semGrupoProducao
    ) {
      console.warn(
        JSON.stringify({
          evento: "solicitacao.grupo_producao_ausente",
          external_ref: draft.external_ref,
          detalhe: error.message,
        }),
      );
      semGrupoProducao = true;
      continue;
    }

    // 42703 = coluna nao existe no banco; PGRST204 = PostgREST nao acha a
    // coluna no schema cache (ausente no banco OU cache atrasado): vendedor e
    // personalizacao ainda nao chegaram ao banco. Primeiro espera o cache
    // recarregar; se persistir, reenvia sem os campos para a entrega nao parar.
    if (
      (error.code === "42703" || error.code === "PGRST204") &&
      /vendedor_nome|vendedor_email|personalizacao/.test(error.message) &&
      !semColunasNovas
    ) {
      if (error.code === "PGRST204" && esperasCache < ESPERAS_CACHE_MS.length) {
        const espera = ESPERAS_CACHE_MS[esperasCache];
        esperasCache += 1;
        await new Promise((resolve) => setTimeout(resolve, espera));
        continue;
      }
      console.warn(
        JSON.stringify({
          evento: "solicitacao.colunas_rb071_ausentes",
          external_ref: draft.external_ref,
          detalhe: error.message,
        }),
      );
      semColunasNovas = true;
      continue;
    }

    if (error.code === "23505") {
      // 23505 = reenvio concorrente ja inseriu com o mesmo external_ref.
      // Nao e falha: devolvemos a linha existente para a resposta ser idempotente.
      const { data: existing } = await admin
        .from("solicitacoes")
        .select("id, numero")
        .eq("external_ref", draft.external_ref)
        .maybeSingle();
      if (existing) {
        return { id: existing.id as string, numero: existing.numero as string, ja_existia: true, avisar: false };
      }
            // Colisao que nao e reenvio. Com o numero gerado dentro do INSERT
            // (trigger trg_assign_numero_solicitacao) o banco serializa e isso nao
            // acontece; se aparecer, alguem gravou numero por fora (tela). Fica no
            // log porque antes era invisivel: a entrega so parecia lenta.
            console.warn(
              JSON.stringify({
                evento: "solicitacao.numero_colidiu",
                external_ref: draft.external_ref,
                numero: draft.numero ?? null,
                tentativa,
                detalhe: error.message,
              }),
            );
      if (tentativa < MAX_TENTATIVAS_NUMERO) {
        await new Promise((resolve) => setTimeout(resolve, 25 * tentativa));
        continue;
      }
      throw new Error(
        `insert solicitacoes: ${error.message} (apos ${tentativa} tentativas)`,
      );
    }

    throw new Error(`insert solicitacoes: ${error.message}`);
  }
}