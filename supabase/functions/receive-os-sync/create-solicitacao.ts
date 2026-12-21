import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { buildSolicitacaoDraft, type OsPayload, toInsertRow } from "./mapping.ts";

/**
 * Cria a solicitacao. Devolve o id e o numero, ou lanca para o chamador
 * decidir o status da resposta.
 */
export async function createSolicitacao(
  admin: SupabaseClient,
  payload: OsPayload,
  tenantId: string,
  solicitanteId: string | null = null,
  solicitanteNome: string | null = null,
): Promise<{ id: string; numero: string }> {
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

  for (let tentativa = 1; ; tentativa += 1) {
    const draft = buildSolicitacaoDraft(payload, {
      numero: numeroDeReserva,
      tenantId,
      solicitanteId,
      solicitanteNome,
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
      return { id: data.id as string, numero: data.numero as string };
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

    // 42703/PGRST204 em vendedor/personalizacao (RB-071): migration
    // 20261228120000 ainda nao chegou ao banco. Reenvia sem os campos uma vez.
    if (
      (error.code === "42703" || error.code === "PGRST204") &&
      /vendedor_nome|vendedor_email|personalizacao/.test(error.message) &&
      !semColunasNovas
    ) {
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
        return { id: existing.id as string, numero: existing.numero as string };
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