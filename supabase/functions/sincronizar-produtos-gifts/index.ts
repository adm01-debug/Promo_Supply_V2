/**
 * Espelho de catalogo do Promo Gifts V4 para o Promo Supply.
 *
 * O dono do dado e o Gifts (decisao de 06/12/2026): cadastro de produto e a
 * forma como ele pode ser personalizado nascem la. O Supply guarda uma copia
 * porque nao existe FK entre projetos Supabase e a compra precisa de join local
 * com pedido, cotacao e fornecedor.
 *
 * Escopo: o que a COMPRA consome. Preco de venda, mockup, area grafica e
 * simulacao ficam no Gifts/Design e nao entram aqui.
 *
 * Fluxo: le `products`, `print_area_techniques`, `tabela_preco_gravacao_oficial`
 * e `tabela_preco_gravacao_oficial_faixa` no Gifts por REST -> monta o lote ->
 * chama `aplicar_espelho_gifts_produtos` aqui. A funcao
 * do banco sobrescreve campo de cadastro e preserva campo de operacao, entao a
 * rotina nao apaga preco de referencia nem fornecedor preferencial da compra.
 *
 * Autenticacao: service role ou `x-sync-cron-key` (segredo no Vault).
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  analisarContrato,
  ehErroDeContrato,
  respostaDeContrato,
} from "../_shared/contrato_erro.ts";
import { SincronizarGiftsContract } from "../_shared/contracts.ts";

const CONTRATO = { name: "sincronizar-produtos-gifts", version: "v1" };
import { buildCorsHeaders } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { recordCronHeartbeat } from "../_shared/cronHealth.ts";

/**
 * Nome do batimento em `public.cron_heartbeats`. Tem de casar com o jobname do
 * pg_cron (job 170 `sincronizar-produtos-gifts`): `cron_watchdog()` cruza
 * `j.jobname = h.job_name OR j.command ILIKE '%' || h.job_name || '%'`, e o
 * comando do job (`_invoke_sincronizar_produtos_gifts`) usa underscore, entao o
 * casamento so acontece pelo jobname.
 */
const JOB_CRON = "sincronizar-produtos-gifts";

const SELF_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SELF_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

/** Tamanho da pagina lida do Gifts por REST. */
const PAGINA_GIFTS = 500;
/** Tamanho do lote entregue a funcao do banco (uma transacao por lote). */
const LOTE_ESCRITA = 100;
/** Teto de seguranca: o catalogo tem milhares de linhas; 80 paginas x 500 = 40k. */
const MAX_PAGINAS = 80;

interface ChamadaGifts {
  url: string;
  key: string;
}

interface ProdutoLote {
  gifts_product_id: string;
  codigo: string;
  nome: string;
  descricao: string | null;
  unidade: string;
  codigo_ncm: string | null;
  imagem_url: string | null;
  tags: string[] | null;
  ativo: boolean;
}

interface TecnicaLote {
  gifts_product_id: string;
  gifts_technique_id: string;
  tecnica_codigo: string | null;
  tecnica_nome: string | null;
  preco_base: number | null;
  preco_por_cor: number | null;
  preco_por_posicao: number | null;
  preco_por_unidade: number | null;
  max_cores: number | null;
  max_area: unknown;
  posicoes_disponiveis: unknown;
  prazo_producao_dias: number | null;
  recomendada: boolean;
}

/** Faixa de quantidade da tabela oficial: define preco unitario e prazo. */
interface FaixaTecnica {
  precoUnitario: number | null;
  prazoDias: number | null;
}

function json(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...buildResponseHeaders(cors), "Content-Type": "application/json" },
  });
}

/** Le uma pagina de uma tabela/view do Gifts pelo REST nativo. */
async function lerGifts<T>(
  gifts: ChamadaGifts,
  recurso: string,
  query: string,
  from: number,
): Promise<{ data: T[]; total: number | null }> {
  const url = `${gifts.url}/rest/v1/${recurso}?${query}&limit=${PAGINA_GIFTS}&offset=${from}`;
  const res = await fetch(url, {
    headers: {
      apikey: gifts.key,
      Authorization: `Bearer ${gifts.key}`,
      Prefer: "count=exact",
      Range: `${from}-${from + PAGINA_GIFTS - 1}`,
    },
  });

  if (!res.ok) {
    const detalhe = await res.text();
    throw new Error(`Gifts ${recurso} ${res.status}: ${detalhe.slice(0, 300)}`);
  }

  // `Content-Range: 0-499/12345` -> 12345
  const faixa = res.headers.get("content-range") ?? "";
  const total = faixa.includes("/") ? Number(faixa.split("/")[1]) : null;

  return {
    data: (await res.json()) as T[],
    total: Number.isFinite(total) ? total : null,
  };
}

/** Primeiro elemento de um campo que pode vir como array do Postgres. */
function primeiro(valor: unknown): string | null {
  if (Array.isArray(valor)) {
    const achado = valor.find((v) => typeof v === "string" && v.trim() !== "");
    return typeof achado === "string" ? achado : null;
  }
  return typeof valor === "string" && valor.trim() !== "" ? valor : null;
}

function numero(valor: unknown): number | null {
  if (valor === null || valor === undefined) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function paraProduto(bruto: Record<string, unknown>): ProdutoLote | null {
  const id = typeof bruto.id === "string" ? bruto.id : null;
  const codigo = primeiro(bruto.sku);
  if (!id || !codigo) return null;

  const nome = typeof bruto.name === "string" && bruto.name.trim() !== ""
    ? bruto.name.trim()
    : codigo;

  return {
    gifts_product_id: id,
    codigo,
    nome,
    // `description` vem vazio em produtos antigos, mas o Gifts ja tem o texto na
    // meta description / resumo curto / descricao de IA. Ordem: completa > curta > IA > SEO.
    descricao: primeiro(bruto.description) ?? primeiro(bruto.short_description) ??
      primeiro(bruto.ai_description) ?? primeiro(bruto.meta_description),
    unidade: "un",
    codigo_ncm: primeiro(bruto.ncm_code),
    imagem_url: primeiro(bruto.images) ?? primeiro(bruto.primary_image_url),
    tags: Array.isArray(bruto.tags) && bruto.tags.every((t) => typeof t === "string")
      ? bruto.tags as string[]
      : null,
    ativo: bruto.is_active === false ? false : true,
  };
}

/**
 * No Gifts a personalizacao e modelada por area de impressao: cada linha de
 * `print_area_techniques` aponta produto -> local + tabela de preco oficial.
 * Agrega uma linha por (produto, tabela) porque e a tabela que define a tecnica
 * e o preco; as areas viram as posicoes disponiveis.
 */
function paraTecnica(
  areas: Record<string, unknown>[],
  tabelas: Map<string, Record<string, unknown>>,
  faixas: Map<string, FaixaTecnica>,
): TecnicaLote | null {
  const referencia = areas[0];
  const productId = typeof referencia?.product_id === "string" ? referencia.product_id : null;
  const tabelaId = typeof referencia?.tabela_preco_id === "string" ? referencia.tabela_preco_id : null;
  if (!productId || !tabelaId) return null;

  const tabela = tabelas.get(tabelaId) ?? {};
  const codigo = primeiro(tabela.codigo) ?? primeiro(tabela.grupo_tecnica);
  const nome = primeiro(tabela.nome) ?? primeiro(tabela.grupo_tecnica) ?? codigo;

  const posicoes: Array<{
    codigo: string | null;
    nome: string | null;
    largura_cm: number | null;
    altura_cm: number | null;
  }> = [];
  let maxLargura: number | null = null;
  let maxAltura: number | null = null;
  let custoMinimo: number | null = null;
  let prazoMaximo: number | null = null;

  for (const area of areas) {
    const largura = numero(area.max_width);
    const altura = numero(area.max_height);
    const custo = numero(area.unit_cost);
    const prazo = numero(area.production_days);

    if (largura !== null) maxLargura = maxLargura === null ? largura : Math.max(maxLargura, largura);
    if (altura !== null) maxAltura = maxAltura === null ? altura : Math.max(maxAltura, altura);
    if (custo !== null) custoMinimo = custoMinimo === null ? custo : Math.min(custoMinimo, custo);
    if (prazo !== null) prazoMaximo = prazoMaximo === null ? prazo : Math.max(prazoMaximo, prazo);

    posicoes.push({
      codigo: primeiro(area.location_code),
      nome: primeiro(area.location_name),
      largura_cm: largura,
      altura_cm: altura,
    });
  }

  const faixa = faixas.get(tabelaId);

  return {
    gifts_product_id: productId,
    gifts_technique_id: tabelaId,
    tecnica_codigo: codigo,
    tecnica_nome: nome,
    preco_base: numero(tabela.preco_minimo_unitario),
    // `cobra_por_cor` e booleano no Gifts; nao existe preco por cor solto.
    preco_por_cor: null,
    preco_por_posicao: custoMinimo,
    // Preco de referencia da tecnica: primeira faixa de quantidade do Gifts
    // (`unit_cost` da area nunca e preenchido la).
    preco_por_unidade: faixa?.precoUnitario ?? custoMinimo,
    max_cores: numero(tabela.max_cores),
    max_area: maxLargura !== null || maxAltura !== null
      ? { largura_cm: maxLargura, altura_cm: maxAltura }
      : null,
    posicoes_disponiveis: posicoes,
    prazo_producao_dias: faixa?.prazoDias ?? prazoMaximo,
    recomendada: false,
  };
}

/** Tabelas oficiais de preco de gravacao (99 linhas), indexadas por id. */
async function carregarTabelasPreco(
  gifts: ChamadaGifts,
): Promise<Map<string, Record<string, unknown>>> {
  const mapa = new Map<string, Record<string, unknown>>();
  const { data } = await lerGifts<Record<string, unknown>>(
    gifts,
    "tabela_preco_gravacao_oficial",
    "select=id,codigo,nome,grupo_tecnica,max_cores,cobra_por_cor,preco_minimo_unitario,ativo&order=codigo.asc",
    0,
  );
  for (const linha of data) {
    if (typeof linha.id === "string") mapa.set(linha.id, linha);
  }
  return mapa;
}

/** Faixas de quantidade (952 linhas): preco/prazo de referencia por tabela. */
async function carregarFaixasPreco(gifts: ChamadaGifts): Promise<Map<string, FaixaTecnica>> {
  const mapa = new Map<string, FaixaTecnica>();
  const porTabela = new Map<string, Record<string, unknown>[]>();

  for (let pagina = 0; pagina < 20; pagina++) {
    const { data } = await lerGifts<Record<string, unknown>>(
      gifts,
      "tabela_preco_gravacao_oficial_faixa",
      "select=tabela_preco_gravacao_id,quantidade_minima,preco_unitario,prazo_dias&order=quantidade_minima.asc",
      pagina * PAGINA_GIFTS,
    );
    if (data.length === 0) break;

    for (const linha of data) {
      const id = typeof linha.tabela_preco_gravacao_id === "string"
        ? linha.tabela_preco_gravacao_id
        : null;
      if (!id) continue;
      const lista = porTabela.get(id) ?? [];
      lista.push(linha);
      porTabela.set(id, lista);
    }

    if (data.length < PAGINA_GIFTS) break;
  }

  for (const [id, lista] of porTabela) {
    // Faixa de menor quantidade = preco de referencia da tecnica.
    const menor = lista.reduce<Record<string, unknown> | null>((melhor, linha) => {
      const q = numero(linha.quantidade_minima) ?? Number.POSITIVE_INFINITY;
      const atual = melhor ? numero(melhor.quantidade_minima) ?? Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY;
      return q < atual ? linha : melhor;
    }, null);

    let prazoDias: number | null = null;
    for (const linha of lista) {
      const prazo = numero(linha.prazo_dias);
      if (prazo !== null) prazoDias = prazoDias === null ? prazo : Math.max(prazoDias, prazo);
    }

    mapa.set(id, {
      precoUnitario: numero(menor?.preco_unitario),
      prazoDias,
    });
  }

  return mapa;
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
  const log = new EdgeLogger("sincronizar-produtos-gifts", requestId);
  const inicio = performance.now();
  // Fora do try para o batimento do cron tambem alcancar o bloco catch; criar o
  // cliente nao faz chamada de rede, so monta o objeto.
  const supabase = createClient(SELF_URL, SELF_KEY, {
    auth: { persistSession: false },
  });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const cronKey = req.headers.get("x-sync-cron-key") ?? "";
    const chaveCron = Deno.env.get("SYNC_CRON_KEY") ?? "";
    const ehServiceRole = bearer !== "" && bearer === SELF_KEY;
    const ehCron = chaveCron !== "" && cronKey === chaveCron;

    if (!ehServiceRole && !ehCron) {
      return json({ error: "Unauthorized" }, 401, cors);
    }

    let giftsUrl = Deno.env.get("GIFTS_SUPABASE_URL") ?? "";
    let giftsKey = Deno.env.get("GIFTS_SERVICE_KEY") ?? "";

    if (!giftsUrl || !giftsKey) {
      const { data: segredos, error: erroVault } = await supabase
        .rpc("ler_segredos_gifts" as never);

      if (erroVault) {
        log.error("falha ao ler o Vault", { error: erroVault.message });
        return json({ error: "Credenciais do Gifts indisponiveis" }, 500, cors);
      }
      const lidos = (segredos ?? {}) as unknown as { gifts_url?: string; gifts_service_key?: string };
      if (lidos.gifts_url) giftsUrl = lidos.gifts_url;
      if (lidos.gifts_service_key) giftsKey = lidos.gifts_service_key;
    }

    if (!giftsUrl || !giftsKey) {
      log.error("Gifts nao configurado: GIFTS_SUPABASE_URL/GIFTS_SERVICE_KEY e gifts_url/gifts_service_key ausentes");
      return json({
        error: "Gifts nao configurado",
        detalhe: "Defina GIFTS_SUPABASE_URL e GIFTS_SERVICE_KEY (ou os segredos gifts_url/gifts_service_key no Vault).",
      }, 500, cors);
    }

    // `dry_run === true` fazia QUALQUER outro valor ("true", 1, "sim") virar
    // execucao REAL da sincronizacao. Agora o contrato exige booleano.
    const corpo = analisarContrato(
      SincronizarGiftsContract,
      await req.json().catch(() => ({})),
      CONTRATO,
    ) as { organization_id: string; dry_run?: boolean };
    const organizationId = corpo.organization_id;
    const simular = corpo.dry_run === true;

    const gifts: ChamadaGifts = { url: giftsUrl.replace(/\/$/, ""), key: giftsKey };

    // ── Produtos ativos do catalogo ──
    const produtos = new Map<string, ProdutoLote>();
    let totalGifts: number | null = null;
    let descartados = 0;

    for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
      const { data, total } = await lerGifts<Record<string, unknown>>(
        gifts,
        "products",
        "select=id,sku,name,description,short_description,ai_description,meta_description,ncm_code,images,primary_image_url,tags,is_active&is_active=eq.true&order=sku.asc",
        pagina * PAGINA_GIFTS,
      );
      if (total !== null) totalGifts = total;
      if (data.length === 0) break;

      for (const bruto of data) {
        const p = paraProduto(bruto);
        if (p) produtos.set(p.gifts_product_id, p);
        else descartados++;
      }

      if (data.length < PAGINA_GIFTS) break;
    }

    log.info("leitura de produtos concluida", {
      recebidos: produtos.size,
      total_gifts: totalGifts,
      descartados,
    });

    // ── Tecnicas: cada area de impressao aponta produto -> tabela oficial ──
    const tabelas = await carregarTabelasPreco(gifts);
    const faixasPorTabela = await carregarFaixasPreco(gifts);
    const areasPorProduto = new Map<string, Map<string, Record<string, unknown>[]>>();
    for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
      const { data } = await lerGifts<Record<string, unknown>>(
        gifts,
        "print_area_techniques",
        "select=product_id,tabela_preco_id,location_code,location_name,max_width,max_height,production_days,unit_cost&is_active=eq.true&order=product_id.asc",
        pagina * PAGINA_GIFTS,
      );
      if (data.length === 0) break;

      for (const area of data) {
        const id = typeof area.product_id === "string" ? area.product_id : null;
        const tabelaId = typeof area.tabela_preco_id === "string" ? area.tabela_preco_id : null;
        // so tecnica de produto que entrou no lote: evita gravar orfao.
        if (!id || !tabelaId || !produtos.has(id)) continue;
        let doProduto = areasPorProduto.get(id);
        if (!doProduto) {
          doProduto = new Map();
          areasPorProduto.set(id, doProduto);
        }
        const areas = doProduto.get(tabelaId) ?? [];
        areas.push(area);
        doProduto.set(tabelaId, areas);
      }

      if (data.length < PAGINA_GIFTS) break;
    }

    const tecnicas: TecnicaLote[] = [];
    for (const porTabela of areasPorProduto.values()) {
      for (const areas of porTabela.values()) {
        const tecnica = paraTecnica(areas, tabelas, faixasPorTabela);
        if (tecnica) tecnicas.push(tecnica);
      }
    }

    const lote = [...produtos.values()];
    log.info("leitura de tecnicas concluida", { tecnicas: tecnicas.length });

    if (simular) {
      return json({
        dry_run: true,
        produtos: lote.length,
        tecnicas: tecnicas.length,
        total_gifts: totalGifts,
        descartados,
        amostra_produtos: lote.slice(0, 3),
        amostra_tecnicas: tecnicas.slice(0, 3),
      }, 200, cors);
    }

    // ── Escrita em lotes ──
    const acumulado = { inseridos: 0, atualizados: 0, inativados: 0, tecnicas: 0, total: 0 };
    for (let i = 0; i < lote.length; i += LOTE_ESCRITA) {
      const pedaco = lote.slice(i, i + LOTE_ESCRITA);
      const idsPedaco = new Set(pedaco.map((p) => p.gifts_product_id));
      const tecnicasPedaco = tecnicas.filter((t) => idsPedaco.has(t.gifts_product_id));
      // so o ultimo lote pede a inativacao: assim um erro no meio do caminho nao
      // inativa produto que so ainda nao foi processado. O ultimo lote manda o
      // catalogo inteiro da rodada: inativar pelo lote derrubava tudo o que foi
      // gravado nos lotes anteriores.
      const ultimo = i + LOTE_ESCRITA >= lote.length;

      const { data, error } = await supabase.rpc("aplicar_espelho_gifts_produtos", {
        p_organization_id: organizationId,
        p_lote: pedaco,
        p_tecnicas: tecnicasPedaco,
        p_inativar_ausentes: ultimo,
        ...(ultimo ? { p_ids_catalogo: lote.map((p) => p.gifts_product_id) } : {}),
      });

      if (error) {
        log.error("falha ao aplicar lote", { error: error.message, offset: i });
        throw new Error(`aplicar_espelho_gifts_produtos: ${error.message}`);
      }

      const r = data as typeof acumulado;
      acumulado.inseridos += r.inseridos;
      acumulado.atualizados += r.atualizados;
      acumulado.inativados += r.inativados;
      acumulado.tecnicas += r.tecnicas;
      acumulado.total += r.total;
    }

    if (lote.length === 0) {
      log.warn("nenhum produto lido do Gifts; espelho mantido como esta", { total_gifts: totalGifts });
      // Rodada sem leitura congela o espelho do catalogo: entra como erro para
      // o vigia abrir alerta, em vez de passar por sucesso.
      await recordCronHeartbeat(supabase, JOB_CRON, "Nada lido do Gifts; espelho inalterado.");
      return json({ ...acumulado, lidas: 0, total_gifts: totalGifts, aviso: "Nada lido do Gifts; espelho inalterado." }, 200, cors);
    }

    const duracaoMs = Math.round(performance.now() - inicio);
    log.info("sincronizacao concluida", { ...acumulado, duracao_ms: duracaoMs });
    await recordCronHeartbeat(supabase, JOB_CRON);

    // audit_logs nao tem as colunas action/description: o registro sempre falhava
    // com PGRST204. log_audit_event mapeia para os enums reais e resolve o tenant.
    await supabase.rpc("log_audit_event", {
      p_module: "configuracao",
      p_action: "update",
      p_entity_description: `Espelho de catalogo do Gifts: ${acumulado.inseridos} novos, ${acumulado.atualizados} atualizados, ${acumulado.inativados} inativados, ${acumulado.tecnicas} tecnicas`,
      p_metadata: {
        ...acumulado,
        lidas: lote.length,
        total_gifts: totalGifts,
        duracao_ms: duracaoMs,
        organization_id: organizationId,
      },
    }).then(({ error }) => {
      if (error) log.warn("nao foi possivel gravar audit_logs", { error: error.message });
    });

    return json({ ...acumulado, lidas: lote.length, total_gifts: totalGifts, duracao_ms: duracaoMs }, 200, cors);
  } catch (err) {
    if (ehErroDeContrato(err)) {
      return respostaDeContrato(err, crypto.randomUUID().slice(0, 8), cors);
    }
    const mensagem = err instanceof Error ? err.message : String(err);
    log.error("sincronizacao falhou", { error: mensagem });
    await recordCronHeartbeat(supabase, JOB_CRON, mensagem);
    // `mensagem` ja foi para o log, o batimento e o heartbeat; devolve-la no corpo
    // expoe SQL/host interno a quem chamou a edge (CodeQL #36).
    return json({ error: "Sincronizacao falhou" }, 500, cors);
  }
});