// Deno unit tests da cobranca de prazo do fornecedor (tarefa [28] da coordenacao).
// Run: deno test --allow-env --allow-read supabase/functions/check-sla-alerts
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  cobrarPrazoDosFornecedores,
  dataBR,
  diaEmSaoPaulo,
  diasAte,
  textoParaFornecedor,
  mensagemParaComprador,
  nomeDoFornecedor,
  prazoEmPalavras,
  somaDias,
  textoParaGrupo,
  type PedidoEmRisco,
} from "./prazoFornecedor.ts";
import { limitesPorEmpresa } from "./limitesSla.ts";

/** Todo destino possivel do canal, para os fakes aceitarem a uniao real. */
type DestinoDoTeste = { telefone?: string; email?: string; grupoKey?: string };

// deno-lint-ignore no-explicit-any
type Db = any;

/** db falso: `await supabase.from(...).select().in().lte()` devolve os pedidos. */
function dbFalso(pedidos: unknown[]): Db {
  const cadeia = {
    select: () => cadeia,
    in: () => cadeia,
    lte: () => cadeia,
    then: (resolver: (valor: unknown) => unknown) => resolver({ data: pedidos, error: null }),
  };
  return { from: (tabela: string) => {
    if (tabela !== "pedidos") throw new Error(`tabela inesperada no teste: ${tabela}`);
    return cadeia;
  } };
}

const loggerMudo = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

const AGORA = new Date("2026-12-15T12:00:00.000Z");

function pedido(extra: Partial<PedidoEmRisco> = {}): PedidoEmRisco {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    numero: "PED-900",
    data_previsao: "2026-12-16",
    status: "aprovado",
    comprador_id: "22222222-2222-4222-8222-222222222222",
    tenant_id: "33333333-3333-4333-8333-333333333333",
    fornecedor: { razao_social: "Brindes Sul Ltda", nome_fantasia: "Brindes Sul", telefone: "+55 11 99999-0000" },
    ...extra,
  };
}

Deno.test("diasAte: passado, hoje, amanha e depois de amanha", () => {
  assertEquals(diasAte("2026-12-14", AGORA), -1);
  assertEquals(diasAte("2026-12-15", AGORA), 0);
  assertEquals(diasAte("2026-12-16", AGORA), 1);
  assertEquals(diasAte("2026-12-17T23:59:00Z", AGORA), 2);
});

Deno.test("diasAte: conta o dia civil de Sao Paulo, nao o de UTC", () => {
  // 01:30 de 27/12 em Sao Paulo ainda e 27/12 (04:30Z): nao pode sair "vencido".
  const madrugadaSP = new Date("2026-12-27T04:30:00.000Z");
  assertEquals(diaEmSaoPaulo(madrugadaSP), "2026-12-27");
  assertEquals(diasAte("2026-12-27", madrugadaSP), 0);
  assertEquals(diasAte("2026-12-26", madrugadaSP), -1);
  // 22:00 de 26/12 em Sao Paulo ja e 27/12 em UTC: o dia ainda e 26.
  const noiteSP = new Date("2026-12-27T01:00:00.000Z");
  assertEquals(diaEmSaoPaulo(noiteSP), "2026-12-26");
  assertEquals(diasAte("2026-12-26", noiteSP), 0);
  assertEquals(diasAte("2026-12-27", noiteSP), 1);
});

Deno.test("texto ao fornecedor mostra o dia gravado na previsao", () => {
  const texto = textoParaFornecedor(pedido({ data_previsao: "2026-12-01" }), 0);
  assertEquals(texto.includes("01/12/2026"), true);
  assertEquals(texto.includes("30/11/2026"), false);
});

Deno.test("prazoEmPalavras: plural, hoje e amanha", () => {
  assertEquals(prazoEmPalavras(-3), "venceu ha 3 dias");
  assertEquals(prazoEmPalavras(-1), "venceu ha 1 dia");
  assertEquals(prazoEmPalavras(0), "vence hoje");
  assertEquals(prazoEmPalavras(1), "vence amanha");
  assertEquals(prazoEmPalavras(4), "vence em 4 dias");
});

Deno.test("dataBR e nomeDoFornecedor: formato e fallbacks", () => {
  assertEquals(dataBR("2026-12-16"), "16/12/2026");
  assertEquals(nomeDoFornecedor(pedido().fornecedor), "Brindes Sul");
  assertEquals(nomeDoFornecedor({ razao_social: "So Razao" }), "So Razao");
  assertEquals(nomeDoFornecedor(null), "fornecedor");
  assertEquals(nomeDoFornecedor({ nome_fantasia: "   ", razao_social: " " }), "fornecedor");
});

Deno.test("textoParaFornecedor: identifica o pedido, a data e pergunta o novo prazo", () => {
  const texto = textoParaFornecedor(pedido(), 1);
  assertEquals(texto.includes("PED-900"), true);
  assertEquals(texto.includes("16/12/2026"), true);
  assertEquals(texto.includes("vence amanha"), true);
  assertEquals(texto.includes("Pode responder com a data real de envio"), true);
});

Deno.test("textoParaGrupo e mensagemParaComprador: levam fornecedor e previsao", () => {
  const grupo = textoParaGrupo(pedido(), -2);
  assertEquals(grupo.includes("Brindes Sul"), true);
  assertEquals(grupo.includes("venceu ha 2 dias"), true);
  const aviso = mensagemParaComprador(pedido(), 0);
  assertEquals(aviso.includes("PED-900"), true);
  assertEquals(aviso.includes("vence hoje"), true);
});

Deno.test("cobranca: dispara grupo e fornecedor uma vez e conta os tres fios", async () => {
  const chamadasZapp: Array<{ telefone: string; texto: string; requestId?: string }> = [];
  const chamadasGrupo: Array<{ proposito: string; texto: string }> = [];
  const avisos: Array<{ type?: string; user_id?: string }> = [];

  const resultado = await cobrarPrazoDosFornecedores({
    supabase: dbFalso([pedido()]),
    logger: loggerMudo,
    agora: AGORA,
    enviarGrupo: (proposito: string, texto: string) => {
      chamadasGrupo.push({ proposito, texto });
      return Promise.resolve({ ok: true, entregues: 1, duplicado: false });
    },
    enviarZapp: (destino: DestinoDoTeste, texto: string, opcoes?: { requestId?: string }) => {
      chamadasZapp.push({ telefone: destino.telefone ?? "", texto, requestId: opcoes?.requestId });
      return Promise.resolve({ ok: true, entregues: 1, duplicado: false });
    },
    registrarAviso: (_db, alvo) => {
      avisos.push({ type: alvo.type, user_id: alvo.user_id });
      return Promise.resolve({ ok: true });
    },
  });

  assertEquals(resultado.prazo_pedidos_em_risco, 1);
  assertEquals(resultado.prazo_cobrancas, 1);
  assertEquals(resultado.prazo_grupos, 1);
  assertEquals(resultado.prazo_fornecedores, 1);
  assertEquals(resultado.prazo_sem_contato, 0);
  assertEquals(chamadasGrupo.length, 1);
  assertEquals(chamadasGrupo[0].proposito, "COMPRAS");
  assertEquals(chamadasZapp.length, 1);
  assertEquals(chamadasZapp[0].telefone, "5511999990000");
  assertEquals(chamadasZapp[0].requestId?.startsWith("prazo-"), true);
  assertEquals(avisos.length, 1);
  assertEquals(avisos[0].type, "prazo_fornecedor_cobrado");
});

Deno.test("cobranca: pedido ja cobrado na janela nao manda nada de novo", async () => {
  let grupoChamado = 0;
  let zappChamado = 0;

  const resultado = await cobrarPrazoDosFornecedores({
    supabase: dbFalso([pedido()]),
    logger: loggerMudo,
    agora: AGORA,
    enviarGrupo: () => {
      grupoChamado++;
      return Promise.resolve({ ok: true, entregues: 1, duplicado: false });
    },
    enviarZapp: () => {
      zappChamado++;
      return Promise.resolve({ ok: true, entregues: 1, duplicado: false });
    },
    registrarAviso: () => Promise.resolve({ ok: false, skipped: "duplicada" }),
  });

  assertEquals(resultado.prazo_cobrancas, 0);
  assertEquals(grupoChamado, 0);
  assertEquals(zappChamado, 0);
});

Deno.test("cobranca: fornecedor sem telefone nao recebe, mas o grupo e o comprador sim", async () => {
  let grupoChamado = 0;
  let zappChamado = 0;

  const resultado = await cobrarPrazoDosFornecedores({
    supabase: dbFalso([pedido({ fornecedor: { razao_social: "Brindes Sul Ltda", telefone: "" } })]),
    logger: loggerMudo,
    agora: AGORA,
    enviarGrupo: () => {
      grupoChamado++;
      return Promise.resolve({ ok: true, entregues: 1, duplicado: false });
    },
    enviarZapp: () => {
      zappChamado++;
      return Promise.resolve({ ok: true, entregues: 1, duplicado: false });
    },
    registrarAviso: () => Promise.resolve({ ok: true }),
  });

  assertEquals(resultado.prazo_cobrancas, 1);
  assertEquals(resultado.prazo_grupos, 1);
  assertEquals(resultado.prazo_fornecedores, 0);
  assertEquals(resultado.prazo_sem_contato, 1);
  assertEquals(zappChamado, 0);
  assertEquals(grupoChamado, 1);
});

Deno.test("cobranca: canal do Zapp sem destinatario externo vira aviso ao comprador", async () => {
  const tipos: string[] = [];

  const resultado = await cobrarPrazoDosFornecedores({
    supabase: dbFalso([pedido()]),
    logger: loggerMudo,
    agora: AGORA,
    enviarGrupo: () => Promise.resolve({ ok: false, aguardando: "grupo_nao_configurado:COMPRAS" }),
    enviarZapp: () => Promise.resolve({ ok: false, motivo: "destinatario_nao_resolvido" }),
    registrarAviso: (_db, alvo) => {
      tipos.push(alvo.type ?? "");
      return Promise.resolve({ ok: true });
    },
  });

  assertEquals(resultado.prazo_grupos, 0);
  assertEquals(resultado.prazo_fornecedores, 0);
  assertEquals(resultado.prazo_sem_contato, 1);
  assertEquals(tipos, ["prazo_fornecedor_cobrado", "prazo_fornecedor_sem_canal"]);
});

Deno.test("cobranca: pedido sem comprador nao dispara nada", async () => {
  let qualquerCanal = 0;

  const resultado = await cobrarPrazoDosFornecedores({
    supabase: dbFalso([pedido({ comprador_id: null })]),
    logger: loggerMudo,
    agora: AGORA,
    enviarGrupo: () => {
      qualquerCanal++;
      return Promise.resolve({ ok: true, entregues: 1, duplicado: false });
    },
    enviarZapp: () => {
      qualquerCanal++;
      return Promise.resolve({ ok: true, entregues: 1, duplicado: false });
    },
    registrarAviso: () => Promise.resolve({ ok: true }),
  });

  assertEquals(resultado.prazo_sem_comprador, 1);
  assertEquals(resultado.prazo_cobrancas, 0);
  assertEquals(qualquerCanal, 0);
});

Deno.test("cobranca: erro ao ler os pedidos nao derruba a edge", async () => {
  const dbComErro: Db = {
    from: () => {
      const cadeia = {
        select: () => cadeia,
        in: () => cadeia,
        lte: () => cadeia,
        then: (resolver: (valor: unknown) => unknown) =>
          resolver({ data: null, error: { message: "timeout" } }),
      };
      return cadeia;
    },
  };

  const resultado = await cobrarPrazoDosFornecedores({
    supabase: dbComErro,
    logger: loggerMudo,
    agora: AGORA,
  });

  assertEquals(resultado.prazo_pedidos_em_risco, 0);
  assertEquals(resultado.prazo_cobrancas, 0);
});

Deno.test("cobranca: a janela de risco segue o configurado pela empresa do pedido", async () => {
  const cobrar = (atencao: number | null) =>
    cobrarPrazoDosFornecedores({
      supabase: dbFalso([pedido({ data_previsao: "2026-12-20" })]),
      logger: loggerMudo,
      agora: AGORA,
      limites: limitesPorEmpresa(
        atencao === null ? [] : [{ tenant_id: pedido().tenant_id!, warning_days: atencao, critical_days: 1 }],
      ),
      enviarGrupo: () => Promise.resolve({ ok: true, entregues: 1, duplicado: false }),
      enviarZapp: () => Promise.resolve({ ok: true, entregues: 1, duplicado: false }),
      registrarAviso: () => Promise.resolve({ ok: true }),
    });

  assertEquals((await cobrar(null)).prazo_cobrancas, 0);
  assertEquals((await cobrar(5)).prazo_cobrancas, 1);
});

// --- Janela e "vencido" do bloco de SLA da edge (index.ts) ---------------
// A edge roda em UTC: as 22h de Sao Paulo o relogio ja esta no dia seguinte.
// Antes da correcao `today` vinha de `toISOString()` e o pedido com previsao
// para hoje entrava como `sla_overdue` ("SLA Vencido") antes da meia-noite.
Deno.test("janela do SLA: as 22h de Sao Paulo hoje ainda e hoje", () => {
  const agora = new Date("2026-12-27T01:00:00.000Z"); // 22h de 26/12 em SP
  const today = diaEmSaoPaulo(agora);
  assertEquals(today, "2026-12-26");
  assertEquals(agora.toISOString().split("T")[0], "2026-12-27", "UTC ja virou o dia");
});

Deno.test("vencido do SLA: previsao de hoje nao esta atrasada, a de ontem esta", () => {
  const agora = new Date("2026-12-27T01:00:00.000Z"); // 22h de 26/12 em SP
  const today = diaEmSaoPaulo(agora);
  const isOverdue = (previsao: string) => previsao.slice(0, 10) < today;
  assertEquals(isOverdue("2026-12-26"), false, "vence hoje nao e vencido");
  assertEquals(isOverdue("2026-12-25"), true, "vencida ontem e");
});

Deno.test("somaDias: vira o mes e o ano sem perder o dia", () => {
  assertEquals(somaDias("2026-12-31", 1), "2027-01-01");
  assertEquals(somaDias("2026-12-26", 2), "2026-12-28");
  assertEquals(somaDias("2027-01-01", -1), "2026-12-31");
});
