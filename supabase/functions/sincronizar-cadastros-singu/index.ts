/**
 * Espelho de cadastros do Singu V2 para o Promo Supply.
 *
 * O dono do dado e o Singu (decisao de 06/12/2026). O Supply guarda uma copia
 * porque nao existe FK entre projetos Supabase e porque relatorio de compra
 * precisa de join local com pedido/cotacao/SLA.
 *
 * Fluxo: le `vw_companies_completo` no Singu via `external-data` -> monta o lote
 * -> chama `aplicar_espelho_singu_fornecedores` aqui. A funcao do banco sabe
 * separar campo de cadastro (sobrescreve) de campo de operacao (preserva), entao
 * a rotina nao apaga status/avaliacao/prazo configurados na compra.
 *
 * Autenticacao: service role ou `x-sync-cron-key` (segredo no Vault). Nenhum
 * usuario comum dispara sincronizacao.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildCorsHeaders } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { recordCronHeartbeat } from "../_shared/cronHealth.ts";

/**
 * Nome do batimento em `public.cron_heartbeats`. E o jobname do pg_cron
 * (job 169 `sincronizar-fornecedores-singu`), NAO o nome desta edge:
 * `cron_watchdog()` casa por `j.jobname = h.job_name OR j.command ILIKE ...`,
 * e o comando do job (`_invoke_sincronizar_singu`) nao contem nenhum dos dois.
 * Com o nome da edge o batimento existiria sem nunca ser cruzado com o run.
 */
const JOB_CRON = "sincronizar-fornecedores-singu";

const SELF_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SELF_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

/** Quanto cabe numa chamada ao Singu. `external-data` aceita ate 500. */
const PAGINA_SINGU = 500;
/** Quantas paginas do Singu vao em paralelo na leitura; 2 ja corta a leitura pela metade. */
const CONCORRENCIA_SINGU = 2;
/** Tamanho do lote entregue a funcao do banco (uma transacao por lote). */
const LOTE_ESCRITA = 200;
/** Teto de seguranca: o Singu tem 754 fornecedores hoje; 20 paginas e folga. */
const MAX_PAGINAS = 20;
/** Tentativas por pagina quando o Singu devolve 5xx/429 (timeout do lado dele). */
const TENTATIVAS_SINGU = 3;

interface EmpresaLote {
  singu_company_id: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  cnpj: string | null;
  email: string | null;
  telefone: string | null;
  endereco: string | null;
  cidade: string | null;
  estado: string | null;
  cep: string | null;
  website: string | null;
  segmento: string | null;
}

interface ChamadaSingu {
  url: string;
  key: string;
}

function json(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...buildResponseHeaders(cors), "Content-Type": "application/json" },
  });
}

/**
 * Chama `external-data` do Singu. Ele aceita service role e aplica a allowlist
 * de tabelas do lado de la (so leitura, so tabela declarada la).
 */
async function consultarSingu(
  singu: ChamadaSingu,
  table: string,
  from: number,
  tentativa = 1,
): Promise<{ data: Record<string, unknown>[]; count: number | null }> {
  const res = await fetch(`${singu.url}/functions/v1/external-data`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: singu.key,
      Authorization: `Bearer ${singu.key}`,
    },
    body: JSON.stringify({
      action: "select",
      table,
      // So colunas que existem em `companies`. `vw_companies_completo` (e
      // `company_addresses`) estouram o statement_timeout de ~19s do Singu: qualquer
      // select nelas volta 500 e derrubava a sincronizacao inteira todo dia as 05:10.
      // Email/telefone/cidade/estado/cep vem de company_emails/company_phones/
      // company_addresses, que so respondem com filtro por empresa; ficam nulos aqui
      // ate existir caminho rapido no Singu.
      select: ["id", "razao_social", "nome_fantasia", "cnpj", "is_supplier"].join(","),
      filters: [{ column: "is_supplier", type: "eq", value: true }],
      range: { from, to: from + PAGINA_SINGU - 1 },
      // `exact` conta a tabela inteira antes de paginar e estoura o mesmo timeout;
      // o handler devolve `count` mesmo assim, entao a informacao nao se perde.
      countMethod: "none",
    }),
  });

  if (!res.ok) {
    const detalhe = await res.text();
    // O Singu responde devagar e estoura o proprio `statement_timeout` (~23s) de
    // vez em quando: medido em 14/12/2026, duas chamadas seguidas voltaram 500 e a
    // rodada inteira morreu antes de qualquer escrita. 5xx/429 ai e transitorio,
    // entao repete antes de desistir; 4xx (chave/allowlist) nao melhora repetindo.
    const transitorio = res.status >= 500 || res.status === 429;
    if (transitorio && tentativa < TENTATIVAS_SINGU) {
      await new Promise((espera) => setTimeout(espera, 1500 * tentativa));
      return consultarSingu(singu, table, from, tentativa + 1);
    }
    throw new Error(`Singu external-data ${res.status}: ${detalhe.slice(0, 300)}`);
  }

  const corpo = await res.json() as { data?: Record<string, unknown>[]; count?: number | null; error?: string };
  if (corpo.error) throw new Error(`Singu external-data: ${corpo.error}`);
  return { data: corpo.data ?? [], count: corpo.count ?? null };
}

function paraLote(bruto: Record<string, unknown>): EmpresaLote | null {
  const id = typeof bruto.id === "string" ? bruto.id : null;
  if (!id) return null;

  // fornecedor sem razao social cai para o nome fantasia: o seletor nao pode
  // mostrar linha em branco, e a coluna razao_social aqui e NOT NULL.
  const razao = (bruto.razao_social as string | null)?.trim()
    || (bruto.nome_fantasia as string | null)?.trim()
    || null;
  if (!razao) return null;

  return {
    singu_company_id: id,
    razao_social: razao,
    nome_fantasia: (bruto.nome_fantasia as string | null) ?? null,
    cnpj: (bruto.cnpj as string | null) ?? null,
    email: (bruto.email_principal as string | null) ?? null,
    telefone: (bruto.telefone_principal as string | null) ?? null,
    // `vw_companies_completo` traz cidade/estado/cep da matriz; logradouro fica
    // em `vw_company_addresses` e sera espelhado quando houver demanda de compra.
    endereco: null,
    cidade: (bruto.cidade as string | null) ?? null,
    estado: (bruto.estado as string | null) ?? null,
    cep: (bruto.cep as string | null) ?? null,
    website: null,
    segmento: null,
  };
}

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405, cors);
  }

  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const log = new EdgeLogger("sincronizar-cadastros-singu", requestId);
  const inicio = performance.now();

  // Cliente e tenant ficam fora do try porque a trilha de falha tambem precisa
  // deles: um erro de leitura do Singu nao tem mais o corpo do request em maos.
  const supabase = createClient(SELF_URL, SELF_KEY, {
    auth: { persistSession: false },
  });
  let tenantId = "";
  let organizationId = "";

  /**
   * Grava a trilha em `audit_logs`. O insert precisa de duas tentativas porque
   * `metadata` e jsonb e, em 14/12/2026, a trilha de falha voltou
   * `22P02 invalid input syntax for type bytea` (string que "parece" JSON objeto
   * dentro do jsonb) e a rodada ficou sem registro nenhum. A mensagem completa ja
   * vai em `entity_description` (text, aceita qualquer conteudo), entao o segundo
   * insert leva so `sucesso`/`request_id`: trilha nunca pode se perder por formato.
   */
  const gravarTrilhaSingu = async (trilha: {
    entity_description: string;
    metadata: Record<string, unknown>;
  }): Promise<string | null> => {
    const linha = {
      tenant_id: tenantId,
      organization_id: organizationId || null,
      action_type: "update",
      entity_type: "fornecedor",
      entity_id: "espelho_singu",
      entity_description: trilha.entity_description.slice(0, 1000),
    };

    const { error } = await supabase.from("audit_logs").insert({ ...linha, metadata: trilha.metadata });
    if (!error) return null;

    const { error: erroSeguro } = await supabase.from("audit_logs").insert({
      ...linha,
      metadata: { sucesso: trilha.metadata.sucesso, request_id: trilha.metadata.request_id },
    });
    if (erroSeguro) return `${error.message}; retentativa: ${erroSeguro.message}`;
    return null;
  };

  try {
    // ── Autorizacao: service role ou chave de cron no Vault ──
    const authHeader = req.headers.get("Authorization") ?? "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const cronKey = req.headers.get("x-sync-cron-key") ?? "";
    const chaveCron = Deno.env.get("SYNC_CRON_KEY") ?? "";
    const ehServiceRole = bearer !== "" && bearer === SELF_KEY;
    const ehCron = chaveCron !== "" && cronKey === chaveCron;

    if (!ehServiceRole && !ehCron) {
      return json({ error: "Unauthorized" }, 401, cors);
    }

    // ── Credenciais do Singu: env ou Vault ──
    let singuUrl = Deno.env.get("SINGU_SUPABASE_URL") ?? "";
    let singuKey = Deno.env.get("SINGU_SERVICE_KEY") ?? "";

    if (!singuUrl || !singuKey) {
      // O schema `vault` nao esta no types gerado; a funcao do banco le o Vault e
      // devolve so os dois nomes que esta rotina usa.
      const { data: segredos, error: erroVault } = await supabase
        .rpc("ler_segredos_singu" as never);

      if (erroVault) {
        log.error("falha ao ler o Vault", { error: erroVault.message });
        return json({ error: "Credenciais do Singu indisponiveis" }, 500, cors);
      }
      const lidos = (segredos ?? {}) as unknown as { singu_url?: string; singu_service_key?: string };
      if (lidos.singu_url) singuUrl = lidos.singu_url;
      if (lidos.singu_service_key) singuKey = lidos.singu_service_key;
    }

    if (!singuUrl || !singuKey) {
      log.error("Singu nao configurado: SINGU_SUPABASE_URL/SINGU_SERVICE_KEY e singu_url/singu_service_key ausentes");
      return json({
        error: "Singu nao configurado",
        detalhe: "Defina SINGU_SUPABASE_URL e SINGU_SERVICE_KEY (ou os segredos singu_url/singu_service_key no Vault).",
      }, 500, cors);
    }

    const corpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    organizationId = typeof corpo.organization_id === "string" ? corpo.organization_id : "";
    tenantId = typeof corpo.tenant_id === "string" ? corpo.tenant_id : "";
    const simular = corpo.dry_run === true;

    if (!organizationId || !tenantId) {
      return json({ error: "organization_id e tenant_id sao obrigatorios" }, 400, cors);
    }

    const singu: ChamadaSingu = { url: singuUrl.replace(/\/$/, ""), key: singuKey };

    // ── Leitura paginada ──
    const empresas = new Map<string, EmpresaLote>();
    let totalSingu: number | null = null;
    let descartados = 0;

    const absorver = (data: Record<string, unknown>[]) => {
      for (const bruto of data) {
        const lote = paraLote(bruto);
        if (lote) empresas.set(lote.singu_company_id, lote);
        else descartados++;
      }
    };

    // `companies` e nao `vw_companies_completo`: a view junta contatos/enderecos
    // e estoura o statement_timeout do Singu (~53s medidos em 12/12), o que
    // derrubava a rodada inteira com 500 antes de qualquer escrita.
    const primeira = await consultarSingu(singu, "companies", 0);
    if (primeira.count !== null) totalSingu = primeira.count;
    absorver(primeira.data);

    if (primeira.data.length === PAGINA_SINGU) {
      if (totalSingu !== null) {
        // Uma pagina leva ~15s no Singu (medido em 12/12: 4 paginas = 60s de leitura,
        // metade do timeout de 120s do cron). Com o total da primeira pagina as demais
        // vao em paralelo, no maximo CONCORRENCIA_SINGU por vez para nao pressionar um
        // banco que ja responde devagar.
        const ultimaPagina = Math.min(Math.ceil(totalSingu / PAGINA_SINGU) - 1, MAX_PAGINAS - 1);
        for (let inicioBloco = 1; inicioBloco <= ultimaPagina; inicioBloco += CONCORRENCIA_SINGU) {
          const bloco: number[] = [];
          for (let p = inicioBloco; p <= ultimaPagina && p < inicioBloco + CONCORRENCIA_SINGU; p++) {
            bloco.push(p);
          }
          const paginas = await Promise.all(
            bloco.map((p) => consultarSingu(singu, "companies", p * PAGINA_SINGU)),
          );
          let fim = false;
          for (const pagina of paginas) {
            if (pagina.count !== null) totalSingu = pagina.count;
            absorver(pagina.data);
            // Se `count` for da tabela inteira e nao dos fornecedores, o total estimado
            // passa do fim: a pagina curta encerra a leitura em vez de buscar paginas
            // vazias.
            if (pagina.data.length < PAGINA_SINGU) fim = true;
          }
          if (fim) break;
        }
      } else {
        // Sem `count` nao ha como saber onde termina: pagina em serie, como antes.
        for (let pagina = 1; pagina < MAX_PAGINAS; pagina++) {
          const { data, count } = await consultarSingu(singu, "companies", pagina * PAGINA_SINGU);
          if (count !== null) totalSingu = count;
          if (data.length === 0) break;
          absorver(data);
          if (data.length < PAGINA_SINGU) break;
        }
      }
    }

    const lote = [...empresas.values()];
    const leituraMs = Math.round(performance.now() - inicio);
    log.info("leitura do Singu concluida", {
      recebidas: lote.length,
      total_singu: totalSingu,
      descartadas: descartados,
    });

    if (simular) {
      return json({
        dry_run: true,
        lidas: lote.length,
        total_singu: totalSingu,
        descartadas: descartados,
        amostra: lote.slice(0, 5),
      }, 200, cors);
    }

    // ── Escrita em lotes ──
    const acumulado = { inseridos: 0, atualizados: 0, inativados: 0, total: 0 };
    for (let i = 0; i < lote.length; i += LOTE_ESCRITA) {
      const pedaco = lote.slice(i, i + LOTE_ESCRITA);

      // A inativacao so pode rodar quando TODO o Singu ja esta gravado: se rodar
      // num lote intermediario, os fornecedores que ainda nao foram processados
      // entram na lista de ausentes e sao inativados em massa. Medido em
      // 2026-12-12: com `ultimo` como gatilho, 1800 dos 1944 fornecedores ficaram
      // inativos e o catalogo da tela de compras caiu para 144.
      const ultimo = i + LOTE_ESCRITA >= lote.length;

      const { data, error } = await supabase.rpc("aplicar_espelho_singu_fornecedores", {
        p_organization_id: organizationId,
        p_tenant_id: tenantId,
        p_lote: pedaco,
        p_inativar_ausentes: false,
      });

      if (error) {
        log.error("falha ao aplicar lote", { error: error.message, offset: i });
        throw new Error(`aplicar_espelho_singu_fornecedores: ${error.message}`);
      }

      const r = data as typeof acumulado;
      acumulado.inseridos += r.inseridos;
      acumulado.atualizados += r.atualizados;
      acumulado.inativados += r.inativados;
      acumulado.total += r.total;
    }

    // Passada final com o lote inteiro so para a inativacao. Desde 12/12 a funcao
    // pula o upsert quando `p_inativar_ausentes` e true (migration
    // 20261212140000), entao esta chamada so resolve os ids e roda o UPDATE:
    // refazer o upsert dos 1944 custava ~6,5 s e estourava o statement_timeout.
    if (lote.length > 0) {
      const { data, error } = await supabase.rpc("aplicar_espelho_singu_fornecedores", {
        p_organization_id: organizationId,
        p_tenant_id: tenantId,
        p_lote: lote,
        p_inativar_ausentes: true,
      });

      if (error) {
        log.error("falha na passada de inativacao", { error: error.message });
        throw new Error(`aplicar_espelho_singu_fornecedores (inativacao): ${error.message}`);
      }

      const r = data as typeof acumulado;
      acumulado.inativados = r.inativados;
      acumulado.total = r.total;
    }

    // Nenhum fornecedor lido: nao mexe no espelho, senao a inativacao em massa
    // apagaria o que ja estava sincronizado por causa de uma falha silenciosa.
    // O ramo tambem grava trilha e abre alerta: ate 13/12/2026 ele saia 200 sem
    // `audit_logs`, entao o espelho podia congelar por semanas (por exemplo, se
    // o Singu parasse de marcar `is_supplier`) sem ninguem ver.
    if (lote.length === 0) {
      log.error("nenhum fornecedor lido do Singu; espelho mantido como esta", { total_singu: totalSingu });
      const motivo = (totalSingu ?? 0) > 0
        ? `Singu respondeu ${totalSingu} empresas, mas nenhuma voltou com is_supplier=true`
        : "leitura do Singu voltou vazia";
      try {
        const erroTrilha = await gravarTrilhaSingu({
          entity_description: `Espelho de fornecedores do Singu nao foi atualizado: ${motivo}`,
          metadata: {
            sucesso: false,
            motivo: "nada_lido",
            lidas: 0,
            total_singu: totalSingu,
            request_id: requestId,
          },
        });
        if (erroTrilha) log.warn("nao foi possivel gravar a rodada vazia em audit_logs", { error: erroTrilha });

        // `alert-dispatcher` so faz fan-out de HIGH/CRITICAL; um alerta aberto por vez
        // evita que a rodada diaria vire spam enquanto o problema nao for corrigido.
        const { data: aberto } = await supabase
          .from("system_alerts")
          .select("id")
          .eq("alert_type", "espelho_singu_sem_leitura")
          .eq("tenant_id", tenantId)
          .is("resolved_at", null)
          .limit(1);
        if (!aberto || aberto.length === 0) {
          const { error: erroAlerta } = await supabase.from("system_alerts").insert({
            tenant_id: tenantId,
            alert_type: "espelho_singu_sem_leitura",
            severity: "HIGH",
            message: `Espelho de fornecedores congelado: ${motivo}`,
            metadata: { total_singu: totalSingu, request_id: requestId },
          });
          if (erroAlerta) log.warn("nao foi possivel abrir system_alerts", { error: erroAlerta.message });
        }
      } catch (e) {
        log.warn("falha ao registrar rodada sem leitura", { error: (e as Error).message });
      }
      // Rodada sem leitura congela o espelho: entra como erro para o vigia abrir
      // alerta, em vez de passar por sucesso.
      await recordCronHeartbeat(supabase, JOB_CRON, "Nada lido do Singu; espelho inalterado.");
      return json({ ...acumulado, lidas: 0, total_singu: totalSingu, aviso: "Nada lido do Singu; espelho inalterado." }, 200, cors);
    }

    const duracaoMs = Math.round(performance.now() - inicio);
    log.info("sincronizacao concluida", { ...acumulado, duracao_ms: duracaoMs, leitura_ms: leituraMs });

    // `audit_logs` foi recriada em 2026-07-12 com `action_type` (enum) e
    // `tenant_id` NOT NULL; esta rotina ainda gravava `action`/`description`, que
    // nao existem mais — a trilha de sucesso falhava em silencio (so um warn no
    // log da edge). Corrigido para o contrato atual.
    const erroAuditoria = await gravarTrilhaSingu({
      entity_description:
        `Espelho de fornecedores do Singu: ${acumulado.inseridos} novos, ${acumulado.atualizados} atualizados, ${acumulado.inativados} inativados`,
      metadata: {
        sucesso: true,
        ...acumulado,
        lidas: lote.length,
        total_singu: totalSingu,
        duracao_ms: duracaoMs,
        leitura_ms: leituraMs,
        request_id: requestId,
      },
    });
    if (erroAuditoria) log.warn("nao foi possivel gravar audit_logs", { error: erroAuditoria });
    await recordCronHeartbeat(supabase, JOB_CRON);

    return json({ ...acumulado, lidas: lote.length, total_singu: totalSingu, duracao_ms: duracaoMs }, 200, cors);
  } catch (err) {
    const mensagem = err instanceof Error ? err.message : String(err);
    log.error("sincronizacao falhou", { error: mensagem });
    await recordCronHeartbeat(supabase, JOB_CRON, mensagem);

    // Falha tambem vira trilha. `net._http_response` guarda poucas horas e
    // ninguem olha; sem esta linha a rodada 500 deixava o espelho parecendo
    // fresco. Medido em 2026-12-12: 2 das 4 rodadas do dia voltaram 500 por
    // `statement_timeout` no Singu e `audit_logs` nao registrou nada.
    if (tenantId) {
      const erroAuditoria = await gravarTrilhaSingu({
        entity_description: `Sincronizacao do Singu falhou: ${mensagem}`,
        metadata: { sucesso: false, erro: mensagem, request_id: requestId },
      });
      if (erroAuditoria) log.warn("nao foi possivel gravar a falha em audit_logs", { error: erroAuditoria });
    }

    return json({ error: "Sincronizacao falhou", detalhe: mensagem }, 500, cors);
  }
});
