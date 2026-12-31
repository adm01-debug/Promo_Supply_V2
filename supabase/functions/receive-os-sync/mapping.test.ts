import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildSolicitacaoDraft,
  nomeDoPerfil,
  OsPayloadError,
  toInsertRow,
  validateOsPayload,
  type OsPayload,
  eventoDeCompras,
} from "./mapping.ts";

const OS_ID = "8a1b0f43-2c1e-4d5a-9f77-1c2d3e4f5a6b";
const PEDIDO_CHAMPIONS = "0b6c7d8e-1f2a-4b3c-8d4e-5f6a7b8c9d0e";
const ITEM_CHAMPIONS = "1c7d8e9f-2a3b-4c4d-9e5f-6a7b8c9d0e1f";

function payload(over: Partial<OsPayload> = {}): OsPayload {
  return {
    os_id: OS_ID,
    os_number: "OS-2026-001",
    produto: "Caneca porcelana 325ml",
    produto_sku: "SKU-1",
    quantidade: 10,
    unidade: "un",
    tecnica: "Sublimação - Caneca",
    material: "Porcelana",
    empresa: "Acme LTDA",
    prazo_entrega: "2026-12-01",
    observacoes: "arte aprovada",
    source: "promo_design",
    champions_pedido_id: PEDIDO_CHAMPIONS,
    champions_item_id: ITEM_CHAMPIONS,
    ...over,
  };
}

const opts = { numero: "SOL-000123", tenantId: "11111111-1111-4111-8111-111111111111" };

// â”€â”€ Valores que o CHECK do banco aceita â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ï¿½ï¿½â”€â”€â”€â”€â”€â”€

Deno.test("tipo material e status pendente: unicos valores aceitos pelo schema vivo", () => {
  const d = buildSolicitacaoDraft(payload(), opts);
  assertEquals(d.tipo, "material");
  assertEquals(d.status, "pendente");
  assertEquals(d.prioridade, "alta");
});

Deno.test("external_ref = os_id: chave de idempotencia da origem", () => {
  const d = buildSolicitacaoDraft(payload(), opts);
  assertEquals(d.external_ref, OS_ID);
});

Deno.test("numero e tenant vem do chamador, nao do payload", () => {
  const d = buildSolicitacaoDraft(
    payload({ tenant_id: "99999999-9999-4999-8999-999999999999" }),
    opts,
  );
  assertEquals(d.numero, "SOL-000123");
  assertEquals(d.tenant_id, opts.tenantId);
});

// â”€â”€ Conteudo da solicitacao â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

Deno.test("titulo cita a OS e o produto", () => {
  const d = buildSolicitacaoDraft(payload(), opts);
  assertEquals(d.titulo.includes("OS-2026-001"), true);
  assertEquals(d.titulo.includes("Caneca porcelana 325ml"), true);
});

Deno.test("descricao carrega tecnica, material, SKU e cliente", () => {
  const d = buildSolicitacaoDraft(payload(), opts);
  for (const trecho of ["Sublimação - Caneca", "Porcelana", "SKU-1", "Acme LTDA", "10"]) {
    assertEquals(d.descricao.includes(trecho), true, `faltou ${trecho}`);
  }
});

Deno.test("observacoes marcam a origem e o os_id", () => {
  const d = buildSolicitacaoDraft(payload(), opts);
  assertEquals(d.observacoes.includes("Promo Design"), true);
  assertEquals(d.observacoes.includes(OS_ID), true);
});

Deno.test("prazo_entrega vira data_necessidade em YYYY-MM-DD", () => {
  assertEquals(buildSolicitacaoDraft(payload(), opts).data_necessidade, "2026-12-01");
});

Deno.test("prazo invalido vira null em vez de derrubar o insert", () => {
  assertEquals(
    buildSolicitacaoDraft(payload({ prazo_entrega: "amanha" }), opts).data_necessidade,
    null,
  );
  assertEquals(
    buildSolicitacaoDraft(payload({ prazo_entrega: null }), opts).data_necessidade,
    null,
  );
});

// â”€â”€ Normalizacao de quantidade â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

Deno.test("valor_estimado da origem vira o valor da solicitacao", () => {
  const d = buildSolicitacaoDraft(payload({ valor_estimado: 1234.5 }), opts);
  assertEquals(d.valor_estimado, 1234.5);
});

Deno.test("valor_total e total servem de apelido quando valor_estimado falta", () => {
  assertEquals(
    buildSolicitacaoDraft(payload({ valor_total: "250.00" }), opts).valor_estimado,
    250,
  );
  assertEquals(buildSolicitacaoDraft(payload({ total: 99 }), opts).valor_estimado, 99);
});

Deno.test("sem valor a origem deixa valor_estimado null, nunca zero", () => {
  assertEquals(buildSolicitacaoDraft(payload(), opts).valor_estimado, null);
  assertEquals(buildSolicitacaoDraft(payload({ valor_estimado: 0 }), opts).valor_estimado, null);
  assertEquals(
    buildSolicitacaoDraft(payload({ valor_estimado: "abc" }), opts).valor_estimado,
    null,
  );
  assertEquals(
    buildSolicitacaoDraft(payload({ valor_estimado: -5 }), opts).valor_estimado,
    null,
  );
});

Deno.test("quantidade decimal e arredondada e nunca abaixo de 1", () => {
  assertEquals(buildSolicitacaoDraft(payload({ quantidade: 2.6 }), opts).quantidade, 3);
  assertEquals(buildSolicitacaoDraft(payload({ quantidade: 0.2 }), opts).quantidade, 1);
  assertEquals(buildSolicitacaoDraft(payload({ quantidade: "15" }), opts).quantidade, 15);
});

Deno.test("sem unidade assume 'un'", () => {
  assertEquals(buildSolicitacaoDraft(payload({ unidade: null }), opts).unidade, "un");
});

// â”€â”€ Payload invalido => 422, nao 500 â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

Deno.test("os_id ausente ou nao-UUID e erro de payload", () => {
  assertThrows(() => validateOsPayload(payload({ os_id: undefined })), OsPayloadError);
  assertThrows(() => validateOsPayload(payload({ os_id: "OS-123" })), OsPayloadError);
});

Deno.test("os_number e produto sao obrigatorios", () => {
  assertThrows(() => validateOsPayload(payload({ os_number: "  " })), OsPayloadError);
  assertThrows(() => validateOsPayload(payload({ produto: null })), OsPayloadError);
});

Deno.test("quantidade zero ou negativa e erro de payload", () => {
  assertThrows(() => validateOsPayload(payload({ quantidade: 0 })), OsPayloadError);
  assertThrows(() => validateOsPayload(payload({ quantidade: -3 })), OsPayloadError);
  assertThrows(() => validateOsPayload(payload({ quantidade: "abc" })), OsPayloadError);
});

Deno.test("erro de payload carrega o campo culpado", () => {
  try {
    validateOsPayload(payload({ produto: null }));
    throw new Error("deveria ter lancado");
  } catch (err) {
    assertEquals(err instanceof OsPayloadError, true);
    assertEquals((err as OsPayloadError).field, "produto");
  }
});

// â”€â”€ Texto longo nao estoura o limite da coluna â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

Deno.test("campos de texto sao truncados no limite da coluna", () => {
  const d = buildSolicitacaoDraft(
    payload({ produto: "x".repeat(2000), observacoes: "y".repeat(5000) }),
    opts,
  );
  assertEquals(d.titulo.length <= 200, true);
  assertEquals(d.descricao.length <= 4000, true);
  assertEquals(d.observacoes.length <= 2000, true);
});

Deno.test("origem Promo Champions: texto fala de pedido, nao de OS do Design", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_champions", os_number: "PED-000007" }),
    opts,
  );
  assertEquals(d.titulo.toLowerCase().includes("pedido"), true);
  assertEquals(d.titulo.includes("OS"), false);
  assertEquals(d.descricao.includes("Promo Champions"), true);
  assertEquals(d.descricao.includes("Promo Design"), false);
  assertEquals(d.observacoes.includes("Promo Champions"), true);
  assertEquals(d.external_ref, OS_ID);
});

Deno.test("origem ausente ou desconhecida cai no Promo Design (comportamento anterior)", () => {
  const semSource = buildSolicitacaoDraft(payload({ source: undefined }), opts);
  assertEquals(semSource.descricao.includes("Promo Design"), true);
  assertEquals(semSource.titulo.includes("OS"), true);

  const desconhecida = buildSolicitacaoDraft(payload({ source: "outro_sistema" }), opts);
  assertEquals(desconhecida.descricao.includes("Promo Design"), true);
});

Deno.test("origem Champions grava origem_sistema e os ids do pedido e do item", () => {
  const d = buildSolicitacaoDraft(
    payload({
      source: "promo_champions",
      champions_pedido_id: PEDIDO_CHAMPIONS,
      champions_item_id: ITEM_CHAMPIONS,
    }),
    opts,
  );
  assertEquals(d.origem_sistema, "promo_champions");
  assertEquals(d.champions_pedido_id, PEDIDO_CHAMPIONS);
  assertEquals(d.champions_item_id, ITEM_CHAMPIONS);
  assertEquals(d.external_ref, OS_ID);
});

Deno.test("payload antigo do Champions (sem os ids novos) continua valendo, ids nulos", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_champions", champions_pedido_id: undefined, champions_item_id: undefined }),
    opts,
  );
  assertEquals(d.origem_sistema, "promo_champions");
  assertEquals(d.champions_pedido_id, null);
  assertEquals(d.champions_item_id, null);
});

Deno.test("id do Champions fora do formato UUID vira null em vez de derrubar o insert", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_champions", champions_pedido_id: "PED-7", champions_item_id: 42 }),
    opts,
  );
  assertEquals(d.champions_pedido_id, null);
  assertEquals(d.champions_item_id, null);
});

Deno.test("origem Design grava o pedido e o item: e a chave da compra unica", () => {
  const d = buildSolicitacaoDraft(payload(), opts);
  assertEquals(d.origem_sistema, "promo_design");
  assertEquals(d.champions_pedido_id, PEDIDO_CHAMPIONS);
  assertEquals(d.champions_item_id, ITEM_CHAMPIONS);
  assertEquals(d.papel_compra, "principal");
});

Deno.test("execucao da O.S. fica na personalizacao; o Champions nao a informa", () => {
  assertEquals(buildSolicitacaoDraft(payload({ execucao: "Externa" }), opts).personalizacao?.execucao, "externa");
  assertEquals(buildSolicitacaoDraft(payload({ execucao: "talvez" }), opts).personalizacao?.execucao, undefined);
  assertEquals(buildSolicitacaoDraft(payload({ source: "promo_champions", execucao: "externa" }), opts).personalizacao?.execucao, undefined);
});

Deno.test("SKU do Gifts vai para a coluna produto_sku (sai em compra.emitida)", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_champions", produto_sku: "  XBZ-15095-ROX  " }),
    opts,
  );
  assertEquals(d.produto_sku, "XBZ-15095-ROX");
  assertEquals(toInsertRow(d).produto_sku, "XBZ-15095-ROX");
});

Deno.test("payload sem SKU nasce com produto_sku null", () => {
  const d = buildSolicitacaoDraft(payload({ source: "promo_champions", produto_sku: undefined }), opts);
  assertEquals(d.produto_sku, null);
});

// --- Personalizacao do item (TAREFA "Supply le personalizacoes na OS") ------
// O pedido do Champions era traduzido so com produto e quantidade: cor, local
// e pecas personalizadas chegavam no payload e eram descartadas, e o comprador
// tinha que perguntar antes de cotar.

Deno.test("cor, local e pecas personalizadas entram na descricao", () => {
  const d = buildSolicitacaoDraft(
    payload({ cor: "Azul marinho", local: "Lado A", quantidade_personalizada: 40 }),
    opts,
  );
  assertEquals(d.descricao.includes("Personalizacao:"), true);
  assertEquals(d.descricao.includes("cor Azul marinho"), true);
  assertEquals(d.descricao.includes("local Lado A"), true);
  assertEquals(d.descricao.includes("40 pç personalizadas"), true);
});

Deno.test("sem cor nem local a linha de personalizacao nao existe", () => {
  const d = buildSolicitacaoDraft(payload(), opts);
  assertEquals(d.descricao.includes("Personalizacao:"), false);
  // a tecnica continua na sua propria linha
  assertEquals(d.descricao.includes("Tecnica: Sublimação - Caneca."), true);
});

Deno.test("personalizacoes[] do contrato viram uma linha por gravacao", () => {
  const d = buildSolicitacaoDraft(
    payload({
      personalizacoes: [
        { gifts_tecnica_id: "t-1", gifts_area_id: "a-1", quantidade: 100, tecnica: "Hot Stamping", local: "Lado A" },
        { tecnica: "Laser", local: "Clip", quantidade: 50 },
      ],
    }),
    opts,
  );
  assertEquals(d.descricao.includes("Hot Stamping em Lado A (100 pç)"), true);
  assertEquals(d.descricao.includes("Laser em Clip (50 pç)"), true);
});

Deno.test("personalizacoes[] com so ids nao inventa nome", () => {
  const d = buildSolicitacaoDraft(
    payload({ personalizacoes: [{ gifts_tecnica_id: "t-1", gifts_area_id: "a-1", quantidade: 10 }] }),
    opts,
  );
  assertEquals(d.descricao.includes("t-1 em a-1 (10 pç)"), true);
});

Deno.test("objeto invalido em personalizacoes e ignorado, sem quebrar a entrega", () => {
  const d = buildSolicitacaoDraft(
    payload({ personalizacoes: [null, "texto", {}, { local: "Lado B" }] }),
    opts,
  );
  assertEquals(d.descricao.includes("Personalizacao: Lado B."), true);
});

Deno.test("gifts_item_id vai para as observacoes para rastreio", () => {
  const id = "3f2a1b4c-5d6e-4f70-8a91-0b1c2d3e4f50";
  const d = buildSolicitacaoDraft(payload({ gifts_item_id: id }), opts);
  assertEquals(d.observacoes.includes(`item Gifts: ${id}`), true);
});

Deno.test("gifts_item_id fora do formato uuid nao vira lixo nas observacoes", () => {
  const d = buildSolicitacaoDraft(payload({ gifts_item_id: "abc" }), opts);
  assertEquals(d.observacoes.includes("item Gifts:"), false);
});

// --- Grupo de producao e grupo de material (RB-069 / RB-070) -----------------
// Antes destes campos, toda solicitacao nascia `tipo = 'material'` e a tela
// mostrava "PE LISO" para qualquer item -- inclusive fabricado personalizado e
// gravacao externa. O grupo tambem decide a sobra: vidro/porcelana +3%.

Deno.test("grupo de producao do payload vai para a coluna, em snake_case", () => {
  const d = buildSolicitacaoDraft(
    payload({ grupo_producao: "Fabricado Personalizado" }),
    opts,
  );
  assertEquals(d.grupo_producao, "fabricado_personalizado");
  assertEquals(toInsertRow(d).grupo_producao, "fabricado_personalizado");
});

Deno.test("os quatro grupos do MANUAL sao aceitos na forma do banco", () => {
  for (const grupo of ["pronta_entrega_liso", "fabricado_liso", "fabricado_personalizado", "gravacao_externa"]) {
    assertEquals(buildSolicitacaoDraft(payload({ grupo_producao: grupo }), opts).grupo_producao, grupo);
  }
});

Deno.test("gravacao externa e reconhecida com acento e caixa alta", () => {
  const d = buildSolicitacaoDraft(payload({ grupo_producao: "GRAVAÇÃO EXTERNA" }), opts);
  assertEquals(d.grupo_producao, "gravacao_externa");
});

Deno.test("grupo desconhecido vira null: grupo errado nao pode decidir caminho de producao", () => {
  const d = buildSolicitacaoDraft(payload({ grupo_producao: "importado" }), opts);
  assertEquals(d.grupo_producao, null);
});

Deno.test("payload sem grupo (Champions de hoje) nasce null, sem quebrar a entrega", () => {
  const d = buildSolicitacaoDraft(payload({ source: "promo_champions" }), opts);
  assertEquals(d.grupo_producao, null);
  assertEquals(d.grupo_material, null);
});

Deno.test("grupo de material vai em minusculo: vidro e Porcelana decidem o +3%", () => {
  assertEquals(buildSolicitacaoDraft(payload({ grupo_material: "Vidro" }), opts).grupo_material, "vidro");
  assertEquals(buildSolicitacaoDraft(payload({ grupo_material: "Porcelana" }), opts).grupo_material, "porcelana");
});

// --- RB-071: vendedor, prazo e personalizacao estruturada -------------------
// O Champions manda quem vendeu, quando o cliente precisa e a personalizacao do
// item. Antes vendedor era descartado e a personalizacao so existia como texto
// dentro da descricao.

Deno.test("vendedor em campos separados vai para as colunas novas", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_champions", vendedor_nome: "  Ana Souza ", vendedor_email: "Ana.Souza@Promo.com " }),
    opts,
  );
  assertEquals(d.vendedor_nome, "Ana Souza");
  assertEquals(d.vendedor_email, "ana.souza@promo.com");
  assertEquals(d.descricao.includes("Vendedor: Ana Souza."), true);
});

Deno.test("vendedor como objeto { nome, email } tambem e aceito", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_champions", vendedor: { nome: "Bruno Lima", email: "bruno@promo.com" } }),
    opts,
  );
  assertEquals(d.vendedor_nome, "Bruno Lima");
  assertEquals(d.vendedor_email, "bruno@promo.com");
});

Deno.test("vendedor como texto unico: @ vira email, sem @ vira nome", () => {
  const porEmail = buildSolicitacaoDraft(payload({ vendedor: "carla@promo.com" }), opts);
  assertEquals(porEmail.vendedor_email, "carla@promo.com");
  assertEquals(porEmail.vendedor_nome, null);

  const porNome = buildSolicitacaoDraft(payload({ vendedor: "Carla Dias" }), opts);
  assertEquals(porNome.vendedor_nome, "Carla Dias");
  assertEquals(porNome.vendedor_email, null);
});

Deno.test("email invalido do vendedor vira null em vez de texto solto", () => {
  const d = buildSolicitacaoDraft(
    payload({ vendedor_nome: "Ana", vendedor_email: "sem-arroba" }),
    opts,
  );
  assertEquals(d.vendedor_email, null);
  assertEquals(d.vendedor_nome, "Ana");
});

Deno.test("Champions sem campo de vendedor: solicitante_email serve de vendedor e o nome sai do perfil", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_champions", solicitante_email: "vendas@promo.com" }),
    { ...opts, solicitanteNome: "Equipe Vendas" },
  );
  assertEquals(d.vendedor_email, "vendas@promo.com");
  assertEquals(d.vendedor_nome, "Equipe Vendas");
});

Deno.test("Champions com vendedor proprio nao troca o nome pelo do solicitante", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_champions", solicitante_email: "vendas@promo.com", vendedor_nome: "Ana" }),
    { ...opts, solicitanteNome: "Equipe Vendas" },
  );
  assertEquals(d.vendedor_nome, "Ana");
  assertEquals(d.vendedor_email, "vendas@promo.com");
});

Deno.test("Design nao herda vendedor do solicitante: la quem pede e o design", () => {
  const d = buildSolicitacaoDraft(
    payload({ source: "promo_design", solicitante_email: "designer@promo.com" }),
    { ...opts, solicitanteNome: "Designer" },
  );
  assertEquals(d.vendedor_email, null);
  assertEquals(d.vendedor_nome, null);
});

Deno.test("sem vendedor a linha do vendedor nao aparece na descricao", () => {
  assertEquals(buildSolicitacaoDraft(payload(), opts).descricao.includes("Vendedor:"), false);
});

Deno.test("personalizacao estruturada guarda tecnica, cor, local, pecas e gravacoes", () => {
  const d = buildSolicitacaoDraft(
    payload({
      tecnica: "Hot Stamping",
      cor: "Preto",
      local: "Lado A",
      quantidade_personalizada: 100,
      personalizacoes: [{ tecnica: "Laser", local: "Clip", quantidade: 50 }],
    }),
    opts,
  );
  assertEquals(d.personalizacao, {
    tecnica: "Hot Stamping",
    cor: "Preto",
    local: "Lado A",
    quantidade_personalizada: 100,
    gravacoes: [{ tecnica: "Laser", local: "Clip", quantidade: 50 }],
  });
  assertEquals(toInsertRow(d).personalizacao, d.personalizacao);
});

Deno.test("item sem personalizacao grava null, nao objeto vazio", () => {
  const d = buildSolicitacaoDraft(payload({ tecnica: null, personalizacoes: [] }), opts);
  assertEquals(d.personalizacao, null);
});

Deno.test("data_necessidade e apelido de prazo_entrega", () => {
  assertEquals(
    buildSolicitacaoDraft(payload({ prazo_entrega: null, data_necessidade: "2027-01-15" }), opts)
      .data_necessidade,
    "2027-01-15",
  );
  // prazo_entrega continua ganhando quando os dois veem
  assertEquals(
    buildSolicitacaoDraft(
      payload({ prazo_entrega: "2026-12-01", data_necessidade: "2027-01-15" }),
      opts,
    ).data_necessidade,
    "2026-12-01",
  );
});

// --- RB-071: uma solicitacao por item ---------------------------------------

Deno.test("contrato antigo do Champions (os_id = pedido) desmembra por item", () => {
  const d = buildSolicitacaoDraft(
    payload({
      source: "promo_champions",
      os_id: PEDIDO_CHAMPIONS,
      champions_pedido_id: PEDIDO_CHAMPIONS,
      champions_item_id: ITEM_CHAMPIONS,
    }),
    opts,
  );
  assertEquals(d.external_ref, `${PEDIDO_CHAMPIONS}:${ITEM_CHAMPIONS}`);
});

Deno.test("os_id = item do Champions continua sendo a chave: uma OS por item", () => {
  assertEquals(
    buildSolicitacaoDraft(
      payload({
        source: "promo_champions",
        champions_pedido_id: PEDIDO_CHAMPIONS,
        champions_item_id: ITEM_CHAMPIONS,
      }),
      opts,
    ).external_ref,
    OS_ID,
  );
});

Deno.test("Design nunca desmembra: o os_id ja e a OS", () => {
  assertEquals(
    buildSolicitacaoDraft(
      payload({ champions_pedido_id: PEDIDO_CHAMPIONS, champions_item_id: ITEM_CHAMPIONS }),
      opts,
    ).external_ref,
    OS_ID,
  );
});
// --- RB-071: nome do vendedor a partir do perfil -----------------------------

Deno.test("nome do vendedor: full_name igual ao e-mail nao esconde o display_name", () => {
  assertEquals(nomeDoPerfil("ana.souza@promo.com", "Ana Souza", "ana.souza@promo.com"), "Ana Souza");
  assertEquals(nomeDoPerfil("ANA.SOUZA@PROMO.COM", "Ana Souza", "ana.souza@promo.com"), "Ana Souza");
});

Deno.test("nome do vendedor: full_name valido vence o display_name", () => {
  assertEquals(nomeDoPerfil("Ana Souza", "Ana", "ana.souza@promo.com"), "Ana Souza");
});

Deno.test("nome do vendedor: sem nome real devolve null (nao grava e-mail como nome)", () => {
  assertEquals(nomeDoPerfil("ana.souza@promo.com", null, "ana.souza@promo.com"), null);
  assertEquals(nomeDoPerfil("  ", "  ", "ana.souza@promo.com"), null);
});

Deno.test("eventoDeCompras: pedido do Champions pede cotacao; O.S. do Design libera o fabricado", () => {
  const pedido = "5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10";
  const item = "e21a7c34-0000-4000-8000-000000000077";
  const champions = { source: "promo_champions", os_id: item, os_number: "PED-1", produto: "Caneca", quantidade: 10, champions_pedido_id: pedido, champions_item_id: item };
  assertEquals(eventoDeCompras(champions), {
    tipo: "pedido.criado",
    origem: "champions",
    dados: { champions_pedido_id: pedido, champions_item_id: item, numero: "PED-1", item: { descricao: "Caneca - conferir se tem gravação", quantidade: 10 } },
  });
  for (const grupo_producao of ["pronta_entrega_liso", "fabricado_liso", "gravacao_externa"]) {
    const e = eventoDeCompras({ ...champions, grupo_producao });
    assertEquals(typeof e === "string" ? e : e.dados.item, { descricao: "Caneca", quantidade: 10 }, grupo_producao);
  }
  assertEquals(eventoDeCompras({ ...champions, champions_item_id: undefined }), "sem_ids");
  assertEquals(eventoDeCompras({ ...champions, grupo_producao: "fabricado_personalizado" }), "aguarda_os");
  const semNome = eventoDeCompras({ ...champions, produto: undefined });
  assertEquals(typeof semNome === "string" ? semNome : semNome.dados.item, { descricao: "item do pedido PED-1 - conferir se tem gravação", quantidade: 10 });
  assertEquals(eventoDeCompras({ source: "promo_design", os_id: "OS1", os_number: "1234" }), {
    tipo: "os.fechada",
    origem: "design",
    dados: { design_os_id: "OS1", os: "1234" },
  });
  assertEquals(eventoDeCompras({ source: "promo_design" }), "sem_ids");
  assertEquals(eventoDeCompras({ source: "promo_design", os_id: "OS1", execucao: "interna" }), "sem_fabricado");
  assertEquals(eventoDeCompras({ source: "promo_design", os_id: "OS1", grupo_producao: "pronta_entrega_liso" }), "sem_fabricado");
});
