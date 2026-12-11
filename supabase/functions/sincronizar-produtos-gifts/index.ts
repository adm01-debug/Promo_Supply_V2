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
 * Fluxo: le `products`, `variants` e `v_products_with_techniques` no Gifts por
 * REST -> monta o lote -> chama `aplicar_espelho_gifts_produtos` aqui. A funcao
 * do banco sobrescreve campo de cadastro e preserva campo de operacao, entao a
 * rotina nao apaga preco de referencia nem fornecedor preferencial da compra.
 *
 * Autenticacao: service role ou `x-sync-cron-key` (segredo no Vault).
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildCorsHeaders } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { EdgeLogger } from "../_shared/logger.ts";

const SELF_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SELF_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

/** Tamanho da pagina lida do Gifts por REST. */
const PAGINA_GIFTS = 500;
/** Tamanho do lote entregue a funcao do banco (uma transacao por lote). */
const LOTE_ESCRITA = 100;
/** Teto de seguranca: o catalogo tem milhares de linhas; 60 paginas x 500 = 30k. */
const MAX_PAGINAS = 60;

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
    descricao: typeof bruto.description === "string" ? bruto.description : null,
    unidade: "un",
    codigo_ncm: primeiro(bruto.ncm_code) ?? primeiro(bruto.ncm),
    imagem_url: primeiro(bruto.images) ?? primeiro(bruto.primary_image_url),
    tags: Array.isArray(bruto.tags) && bruto.tags.every((t) => typeof t === "string")
      ? bruto.tags as string[]
      : null,
    ativo: bruto.active === false ? false : true,
  };
}

function paraTecnica(bruto: Record<string, unknown>): TecnicaLote[] {
  const productId = typeof bruto.product_id === "string" ? bruto.product_id : null;
  if (!productId) return [];

  const tecnicas = Array.isArray(bruto.techniques) ? bruto.techniques : [];
  const saida: TecnicaLote[] = [];

  for (const item of tecnicas) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const tecnicaId = typeof t.technique_id === "string" ? t.technique_id : null;
    if (!tecnicaId) continue;

    saida.push({
      gifts_product_id: productId,
      gifts_technique_id: tecnicaId,
      tecnica_codigo: typeof t.technique_code === "string" ? t.technique_code : null,
      tecnica_nome: typeof t.technique_name === "string" ? t.technique_name : null,
      preco_base: numero(t.base_price),
      preco_por_cor: numero(t.price_per_color),
      preco_por_posicao: numero(t.price_per_position),
      preco_por_unidade: numero(t.price_per_unit),
      max_cores: numero(t.max_colors),
      max_area: t.max_print_area ?? null,
      posicoes_disponiveis: t.available_positions ?? [],
      prazo_producao_dias: numero(t.production_days),
      recomendada: t.is_recommended === true,
    });
  }

  return saida;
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

    const supabase = createClient(SELF_URL, SELF_KEY, {
      auth: { persistSession: false },
    });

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

    const corpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const organizationId = typeof corpo.organization_id === "string" ? corpo.organization_id : "";
    const simular = corpo.dry_run === true;

    if (!organizationId) {
      return json({ error: "organization_id e obrigatorio" }, 400, cors);
    }

    const gifts: ChamadaGifts = { url: giftsUrl.replace(/\/$/, ""), key: giftsKey };

    // ── Produtos ativos do catalogo ──
    const produtos = new Map<string, ProdutoLote>();
    let totalGifts: number | null = null;
    let descartados = 0;

    for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
      const { data, total } = await lerGifts<Record<string, unknown>>(
        gifts,
        "products",
        "select=id,sku,name,description,ncm_code,ncm,images,primary_image_url,tags,active&active=eq.true&order=sku.asc",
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

    // ── Tecnicas de personalizacao ──
    const tecnicas: TecnicaLote[] = [];
    for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
      const { data } = await lerGifts<Record<string, unknown>>(
        gifts,
        "v_products_with_techniques",
        "select=product_id,techniques&order=product_id.asc",
        pagina * PAGINA_GIFTS,
      );
      if (data.length === 0) break;

      for (const bruto of data) {
        const id = typeof bruto.product_id === "string" ? bruto.product_id : null;
        // so tecnica de produto que entrou no lote: evita gravar orfao.
        if (!id || !produtos.has(id)) continue;
        tecnicas.push(...paraTecnica(bruto));
      }

      if (data.length < PAGINA_GIFTS) break;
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
      // inativa produto que so ainda nao foi processado.
      const ultimo = i + LOTE_ESCRITA >= lote.length;

      const { data, error } = await supabase.rpc("aplicar_espelho_gifts_produtos", {
        p_organization_id: organizationId,
        p_lote: pedaco,
        p_tecnicas: tecnicasPedaco,
        p_inativar_ausentes: ultimo,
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
      return json({ ...acumulado, lidas: 0, total_gifts: totalGifts, aviso: "Nada lido do Gifts; espelho inalterado." }, 200, cors);
    }

    const duracaoMs = Math.round(performance.now() - inicio);
    log.info("sincronizacao concluida", { ...acumulado, duracao_ms: duracaoMs });

    await supabase.from("audit_logs").insert({
      action: "sync",
      entity_type: "produto",
      entity_id: null,
      description: `Espelho de catalogo do Gifts: ${acumulado.inseridos} novos, ${acumulado.atualizados} atualizados, ${acumulado.inativados} inativados, ${acumulado.tecnicas} tecnicas`,
      metadata: { ...acumulado, lidas: lote.length, total_gifts: totalGifts, duracao_ms: duracaoMs },
    }).then(({ error }) => {
      if (error) log.warn("nao foi possivel gravar audit_logs", { error: error.message });
    });

    return json({ ...acumulado, lidas: lote.length, total_gifts: totalGifts, duracao_ms: duracaoMs }, 200, cors);
  } catch (err) {
    const mensagem = err instanceof Error ? err.message : String(err);
    log.error("sincronizacao falhou", { error: mensagem });
    return json({ error: "Sincronizacao falhou", detalhe: mensagem }, 500, cors);
  }
});