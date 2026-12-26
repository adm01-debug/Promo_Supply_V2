/**
 * Espelho de cadastros do Singu V2 para o Promo Supply.
 *
 * O dono do dado e o Singu (decisao de 06/12/2026). O Supply guarda uma copia
 * porque nao existe FK entre projetos Supabase e porque relatorio de compra
 * precisa de join local com pedido/cotacao/SLA.
 *
 * Fluxo: le `companies` no Singu via `external-data` -> busca telefone/e-mail/
 * endereco em `company_phones`/`company_emails`/`company_addresses` filtrados
 * por `company_id` -> monta o lote -> chama `aplicar_espelho_singu_fornecedores`
 * aqui. A funcao do banco sabe separar campo de cadastro (sobrescreve) de campo
 * de operacao (preserva), entao a rotina nao apaga status/avaliacao/prazo
 * configurados na compra. Contato que o Singu nao tem e preservado do espelho
 * atual (o RPC sobrescreveria com null).
 *
 * Autenticacao: service role ou `x-sync-cron-key` (segredo no Vault). Nenhum
 * usuario comum dispara sincronizacao.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  analisarContrato,
  ehErroDeContrato,
  respostaDeContrato,
} from "../_shared/contrato_erro.ts";
import { SincronizarSinguContract } from "../_shared/contracts.ts";

const CONTRATO = { name: "sincronizar-cadastros-singu", version: "v1" };
import { buildCorsHeaders } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { recordCronHeartbeat } from "../_shared/cronHealth.ts";
import {
  agruparPorEmpresa,
  type ContatosFornecedor,
  montarContatos,
  type RegistroContato,
} from "./contatos.ts";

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

/**
 * Contatos: `company_phones`/`company_emails`/`company_addresses` so respondem a
 * `external-data` com filtro `company_id in (...)`. Medido em 21/12/2026:
 * 100 empresas por chamada = 0,6-0,9 s e ~38/31/109 linhas. Lote maior que isso
 * alonga a URL do PostgREST (8 KB de limite) sem ganho de tempo.
 */
const LOTE_CONTATOS = 100;
/** Teto do `external-data` por chamada (o servidor corta em 500 de qualquer forma). */
const PAGINA_CONTATOS = 500;
/** Lotes de contato em paralelo; 2 nao pressiona o Singu que ja responde devagar. */
const CONCORRENCIA_CONTATOS = 2;
/** Teto de seguranca para paginar uma tabela de contato de um lote. */
const MAX_PAGINAS_CONTATOS = 6;

type CamposCadastro = Pick<
  EmpresaLote,
  "email" | "telefone" | "endereco" | "cidade" | "estado" | "cep"
>;

type OpcoesConsultaSingu = {
  select?: string;
  filtros?: Array<{ column: string; type: string; value: unknown }>;
  range?: { from: number; to: number };
  order?: Array<{ column: string; ascending: boolean }>;
  tentativa?: number;
  /** Quantas tentativas no total (inclui a primeira). Padrao: TENTATIVAS_SINGU. */
  tentativas?: number;
};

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

const COLUNAS_EMPRESA = [
  "id",
  "razao_social",
  "nome_fantasia",
  "cnpj",
  "is_supplier",
  "ramo_atividade",
  "industry",
].join(",");

/**
 * Chama `external-data` do Singu. Ele aceita service role e aplica a allowlist
 * de tabelas do lado de la (so leitura, so tabela declarada la).
 */
async function consultarSingu(
  singu: ChamadaSingu,
  table: string,
  from: number,
  opcoes: OpcoesConsultaSingu = {},
): Promise<{ data: Record<string, unknown>[]; count: number | null }> {
  const tentativa = opcoes.tentativa ?? 1;
  const tentativas = opcoes.tentativas ?? TENTATIVAS_SINGU;
  const corpoEnvio: Record<string, unknown> = {
    action: "select",
    table,
    // `vw_companies_completo` estoura o statement_timeout de ~19s do Singu: qualquer
    // select nela volta 500. Telefone/e-mail/endereco vem das tabelas de contato,
    // filtradas por `company_id in (...)` (ver `carregarContatosSingu`).
    select: opcoes.select ?? COLUNAS_EMPRESA,
    filters: opcoes.filtros ?? [{ column: "is_supplier", type: "eq", value: true }],
    range: opcoes.range ?? { from, to: from + PAGINA_SINGU - 1 },
    // `exact` conta a tabela inteira antes de paginar e estoura o mesmo timeout;
    // o handler devolve `count` mesmo assim, entao a informacao nao se perde.
    countMethod: "none",
  };
  if (opcoes.order) corpoEnvio.order = opcoes.order;

  let res: Response;
  try {
    res = await fetch(`${singu.url}/functions/v1/external-data`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: singu.key,
        Authorization: `Bearer ${singu.key}`,
      },
      body: JSON.stringify(corpoEnvio),
    });
  } catch (err) {
    // Rede caiu no meio da leitura: mesma regra do 5xx, repete antes de desistir.
    if (tentativa < tentativas) {
      await new Promise((espera) => setTimeout(espera, 1500 * tentativa));
      return consultarSingu(singu, table, from, { ...opcoes, tentativa: tentativa + 1 });
    }
    throw new Error(`Singu external-data rede: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (!res.ok) {
    const detalhe = await res.text();
    // O Singu responde devagar e estoura o proprio `statement_timeout` (~23s) de
    // vez em quando: medido em 14/12/2026, duas chamadas seguidas voltaram 500 e a
    // rodada inteira morreu antes de qualquer escrita. 5xx/429 ai e transitorio,
    // entao repete antes de desistir; 4xx (chave/allowlist) nao melhora repetindo.
    const transitorio = res.status >= 500 || res.status === 429;
    if (transitorio && tentativa < tentativas) {
      await new Promise((espera) => setTimeout(espera, 1500 * tentativa));
      return consultarSingu(singu, table, from, { ...opcoes, tentativa: tentativa + 1 });
    }
    throw new Error(`Singu external-data ${res.status}: ${detalhe.slice(0, 300)}`);
  }

  const corpo = await res.json() as { data?: Record<string, unknown>[]; count?: number | null; error?: string };
  if (corpo.error) throw new Error(`Singu external-data: ${corpo.error}`);
  return { data: corpo.data ?? [], count: corpo.count ?? null };
}

/**
 * Le uma tabela de contato paginando em blocos de 500 (teto do `external-data`).
 * `falhou` separa "empresa sem contato" de "Singu nao respondeu": no segundo caso
 * o chamador preserva o que ja estava no espelho em vez de apagar contato bom.
 */
async function consultarContatosSingu(
  singu: ChamadaSingu,
  table: string,
  select: string,
  ids: string[],
): Promise<{ linhas: Record<string, unknown>[]; falhou: boolean }> {
  const linhas: Record<string, unknown>[] = [];
  for (let pagina = 0; pagina < MAX_PAGINAS_CONTATOS; pagina++) {
    const from = pagina * PAGINA_CONTATOS;
    try {
      const resposta = await consultarSingu(singu, table, from, {
        select,
        filtros: [{ column: "company_id", type: "in", value: ids }],
        range: { from, to: from + PAGINA_CONTATOS - 1 },
        // Ordem deterministica para paginar sem repetir/perder linha no mesmo lote.
        order: [
          { column: "company_id", ascending: true },
          { column: "id", ascending: true },
        ],
        // 3 tentativas (padrao TENTATIVAS_SINGU): com 2, medido em 21/12/2026, 12 dos
        // 20 lotes de contato morreram no `statement_timeout` do Singu e ~1.200
        // fornecedores ficaram sem telefone/e-mail naquela rodada.
        tentativas: TENTATIVAS_SINGU,
      });
      linhas.push(...resposta.data);
      if (resposta.data.length < PAGINA_CONTATOS) break;
    } catch {
      return { linhas, falhou: true };
    }
  }
  return { linhas, falhou: false };
}

/**
 * Busca telefone/e-mail/endereco das empresas no Singu, em lotes de 100 ids.
 * Falha de contato nao lanca: conta em `falhas` e a empresa fica com o que ja
 * estava no espelho (o cadastro sincroniza mesmo se uma tabela de contato cair).
 */
async function carregarContatosSingu(
  singu: ChamadaSingu,
  ids: string[],
  telefonesCadastrados: Map<string, string | null>,
): Promise<{ contatos: Map<string, ContatosFornecedor>; falhas: number }> {
  const contatos = new Map<string, ContatosFornecedor>();
  let falhas = 0;

  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += LOTE_CONTATOS) lotes.push(ids.slice(i, i + LOTE_CONTATOS));

  const processarLote = async (lote: string[], contaFalha: boolean) => {
    const [fones, emails, enderecos] = await Promise.all([
      consultarContatosSingu(
        singu,
        "company_phones",
        "id,company_id,numero,numero_normalizado,numero_e164,phone_type,is_primary,is_whatsapp",
        lote,
      ),
      consultarContatosSingu(
        singu,
        "company_emails",
        "id,company_id,email,email_type,is_primary,is_verified",
        lote,
      ),
      consultarContatosSingu(
        singu,
        "company_addresses",
        "id,company_id,tipo,tipo_logradouro,logradouro,numero,complemento,bairro,cidade,estado,cep,is_primary",
        lote,
      ),
    ]);
    if ((fones.falhou || emails.falhou || enderecos.falhou) && contaFalha) falhas++;

    const porFone = agruparPorEmpresa(fones.linhas as RegistroContato[]);
    const porEmail = agruparPorEmpresa(emails.linhas as RegistroContato[]);
    const porEndereco = agruparPorEmpresa(enderecos.linhas as RegistroContato[]);

    for (const id of lote) {
      if (!porFone.has(id) && !porEmail.has(id) && !porEndereco.has(id)) continue;
      contatos.set(
        id,
        montarContatos(
          porFone.get(id) ?? [],
          porEmail.get(id) ?? [],
          porEndereco.get(id) ?? [],
          telefonesCadastrados.get(id) ?? null,
        ),
      );
    }
  };

  /**
   * Lote que estourou o timeout do Singu fica com as empresas de fora de
   * `contatos` e, sem contato, o chamador cai no espelho atual: o fornecedor
   * daquele lote passa a rodada sem telefone/e-mail. Repete o lote INTEIRO no fim
   * da fila, quando o Singu ja terminou os lotes bons. `falhas` continua sendo o
   * numero de LOTES que o Singu nao entregou — a repeticao nao soma nem desconta,
   * so melhora o que vai para o espelho.
   */
  const falhos: number[] = [];
  for (let i = 0; i < lotes.length; i += CONCORRENCIA_CONTATOS) {
    const faixa = lotes.slice(i, i + CONCORRENCIA_CONTATOS).map((_, k) => i + k);
    const falhasAntes = falhas;
    await Promise.all(faixa.map((k) => processarLote(lotes[k], true)));
    // So o lote que FALHOU e que nao devolveu linha nenhuma entra na repeticao:
    // lote inteiro sem cadastro de contato no Singu tambem vem vazio, e refazer
    // esse nao muda nada.
    if (falhas > falhasAntes) {
      for (const k of faixa) {
        if (lotes[k].some((id) => contatos.has(id))) continue;
        falhos.push(k);
      }
    }
  }
  for (const k of falhos) await processarLote(lotes[k], false);

  return { contatos, falhas };
}

/**
 * Le do espelho local o que ja esta gravado. O RPC de espelho sobrescreve
 * email/telefone/endereco com o que vier no lote (inclusive null), entao este
 * mapa e o fallback para nao apagar contato que o comprador cadastrou/ajustou
 * quando o Singu nao tem o dado.
 */
async function carregarEspelhoAtual(
  // Cliente untyped da edge: tipar pelo supabase-js generic nao casa com o retorno de createClient().
  // deno-lint-ignore no-explicit-any
  supabase: { from: (tabela: string) => any },
  tenantId: string,
): Promise<Map<string, CamposCadastro>> {
  const mapa = new Map<string, CamposCadastro>();
  const TAMANHO_PAGINA = 1000;
  const texto = (valor: unknown): string | null => {
    if (typeof valor !== "string") return null;
    const limpo = valor.trim();
    return limpo === "" ? null : limpo;
  };

  for (let pagina = 0; pagina < 50; pagina++) {
    const from = pagina * TAMANHO_PAGINA;
    const { data, error } = await supabase
      .from("fornecedores")
      .select("singu_company_id, email, telefone, endereco, cidade, estado, cep")
      .eq("tenant_id", tenantId)
      .not("singu_company_id", "is", null)
      .order("singu_company_id", { ascending: true })
      .range(from, from + TAMANHO_PAGINA - 1);
    if (error) throw new Error(`leitura do espelho atual: ${error.message}`);

    const linhas = (data ?? []) as Array<Record<string, unknown>>;
    for (const linha of linhas) {
      const id = texto(linha.singu_company_id);
      if (!id) continue;
      mapa.set(id, {
        email: texto(linha.email),
        telefone: texto(linha.telefone),
        endereco: texto(linha.endereco),
        cidade: texto(linha.cidade),
        estado: texto(linha.estado),
        cep: texto(linha.cep),
      });
    }
    if (linhas.length < TAMANHO_PAGINA) break;
  }
  return mapa;
}

const textoOuNulo = (valor: unknown): string | null => {
  if (typeof valor !== "string") return null;
  const limpo = valor.trim();
  return limpo === "" ? null : limpo;
};

function paraLote(bruto: Record<string, unknown>): EmpresaLote | null {
  const id = typeof bruto.id === "string" ? bruto.id : null;
  if (!id) return null;

  // fornecedor sem razao social cai para o nome fantasia: o seletor nao pode
  // mostrar linha em branco, e a coluna razao_social aqui e NOT NULL.
  const razao = textoOuNulo(bruto.razao_social) || textoOuNulo(bruto.nome_fantasia);
  if (!razao) return null;

  return {
    singu_company_id: id,
    razao_social: razao,
    nome_fantasia: textoOuNulo(bruto.nome_fantasia),
    cnpj: textoOuNulo(bruto.cnpj),
    // Contato vem depois, de company_phones/company_emails/company_addresses:
    // `companies` nao tem email_principal/telefone_principal/cidade/estado/cep.
    email: null,
    telefone: null,
    endereco: null,
    cidade: null,
    estado: null,
    cep: null,
    website: null,
    segmento: textoOuNulo(bruto.ramo_atividade) ?? textoOuNulo(bruto.industry),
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

    // `dry_run === true` fazia QUALQUER outro valor ("true", 1, "sim") virar
    // execucao REAL da sincronizacao. Agora o contrato exige booleano.
    const corpo = analisarContrato(
      SincronizarSinguContract,
      await req.json().catch(() => ({})),
      CONTRATO,
    ) as { organization_id: string; tenant_id: string; dry_run?: boolean };
    organizationId = corpo.organization_id;
    tenantId = corpo.tenant_id;
    const simular = corpo.dry_run === true;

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

    // ── Contatos e endereco (tabelas por empresa, filtradas por company_id) ──
    // Espelho atual primeiro: o RPC sobrescreve o cadastro com o lote, entao o
    // que ja existe e o fallback quando o Singu nao tem contato (ou a leitura
    // de contato falha) — evita apagar contato bom a cada rodada.
    const espelhoAtual = await carregarEspelhoAtual(supabase, tenantId);
    const telefonesCadastrados = new Map<string, string | null>();
    for (const [id, campos] of espelhoAtual) telefonesCadastrados.set(id, campos.telefone);

    const { contatos, falhas: falhasContatos } = await carregarContatosSingu(
      singu,
      [...empresas.keys()],
      telefonesCadastrados,
    );
    if (falhasContatos > 0) {
      log.warn("lotes de contato com falha no Singu; espelho atual preservado neles", {
        falhas_contato: falhasContatos,
      });
    }

    let contatosPreenchidos = 0;
    for (const empresa of empresas.values()) {
      const contato = contatos.get(empresa.singu_company_id);
      const atual = espelhoAtual.get(empresa.singu_company_id);
      empresa.telefone = contato?.telefone ?? atual?.telefone ?? null;
      empresa.email = contato?.email ?? atual?.email ?? null;
      empresa.endereco = contato?.endereco ?? atual?.endereco ?? null;
      empresa.cidade = contato?.cidade ?? atual?.cidade ?? null;
      empresa.estado = contato?.estado ?? atual?.estado ?? null;
      empresa.cep = contato?.cep ?? atual?.cep ?? null;
      if (empresa.telefone) contatosPreenchidos++;
    }

    const lote = [...empresas.values()];
    const leituraMs = Math.round(performance.now() - inicio);
    log.info("leitura do Singu concluida", {
      recebidas: lote.length,
      total_singu: totalSingu,
      descartadas: descartados,
      contatos_preenchidos: contatosPreenchidos,
      falhas_contato: falhasContatos,
    });

    if (simular) {
      return json({
        dry_run: true,
        lidas: lote.length,
        total_singu: totalSingu,
        descartadas: descartados,
        contatos_preenchidos: contatosPreenchidos,
        falhas_contato: falhasContatos,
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
        contatos_preenchidos: contatosPreenchidos,
        falhas_contato: falhasContatos,
        request_id: requestId,
      },
    });
    if (erroAuditoria) log.warn("nao foi possivel gravar audit_logs", { error: erroAuditoria });
    await recordCronHeartbeat(supabase, JOB_CRON);

    return json({
      ...acumulado,
      lidas: lote.length,
      total_singu: totalSingu,
      duracao_ms: duracaoMs,
      contatos_preenchidos: contatosPreenchidos,
      falhas_contato: falhasContatos,
    }, 200, cors);
  } catch (err) {
    if (ehErroDeContrato(err)) {
      return respostaDeContrato(err, crypto.randomUUID().slice(0, 8), cors);
    }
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

    // `mensagem` ja foi para o log, o batimento, o heartbeat e a trilha; devolve-la
    // no corpo expoe SQL/host interno a quem chamou a edge (CodeQL #35).
    return json({ error: "Sincronizacao falhou" }, 500, cors);
  }
});
