import { describe, expect, it } from "vitest";

import {
  assinaturaDoEvento,
  criarTetoPorSessao,
  limparEvento,
  limparSpan,
  limparTrilha,
  mascararTexto,
  mascararValor,
  semQueryString,
  semRotulos,
} from "@/lib/sentryPrivacidade";

const dois = (n: number) => String(n).padStart(2, "0");

describe("mascararTexto", () => {
  it("troca e-mail, CPF, telefone e token por marcadores", () => {
    expect(mascararTexto("falha ao salvar maria.silva@cliente.com.br")).toBe(
      "falha ao salvar [email]"
    );
    expect(mascararTexto("cpf 123.456.789-09 inválido")).toBe("cpf [cpf] inválido");
    expect(mascararTexto("cpf 12345678909 inválido")).toBe("cpf [cpf] inválido");
    expect(mascararTexto("contato (11) 98765-4321")).toBe("contato [telefone]");
    expect(mascararTexto("whats +55 11 987654321")).toBe("whats [telefone]");
    expect(
      mascararTexto(
        `Bearer ${["eyJhbGciOiJIUzI1NiIs", "eyJzdWIiOiIxMjM0NTY3ODkw", "SflKxwRJSMeKKF2QT4"].join(".")}`
      )
    ).toBe("Bearer [token]");
  });

  it("esconde o valor da chave em erro do Postgres, qualquer que seja a coluna", () => {
    expect(mascararTexto("duplicate key: Key (nome)=(Maria da Silva) already exists.")).toBe(
      "duplicate key: Key (nome)=([valor]) already exists."
    );
    expect(mascararTexto("Key (empresa_id, cpf)=(7, 12345678909) already exists")).toBe(
      "Key (empresa_id, cpf)=([valor]) already exists"
    );
  });
});

describe("bateria de cenários: dado de pessoa nunca passa", () => {
  const frases = [
    (x: string) => `Erro ao salvar colaborador ${x}`,
    (x: string) => `${x} não encontrado`,
    (x: string) => `payload={"campo":"${x}","ok":false}`,
    (x: string) => `GET /rest/v1/tabela?filtro=eq.${x}&select=*`,
  ];

  it("600 CPFs em 3 formatos e 4 frases", () => {
    let conferidos = 0;
    for (let i = 0; i < 200; i += 1) {
      const d = String((12345678901 + i * 48611777) % 100000000000).padStart(11, "0");
      const formatos = [
        d,
        `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`,
        `${d.slice(0, 9)}-${d.slice(9)}`,
      ];
      for (const cpf of formatos) {
        const saida = mascararTexto(frases[i % frases.length](cpf));
        expect(saida, cpf).not.toContain(cpf);
        expect(saida, cpf).not.toMatch(/\d{5,}/);
        conferidos += 1;
      }
    }
    expect(conferidos).toBe(600);
  });

  it("telefones de todos os DDDs em 7 formatos", () => {
    let conferidos = 0;
    for (let ddd = 11; ddd <= 99; ddd += 1) {
      const a = dois((ddd * 37) % 100) + dois((ddd * 53) % 100);
      const b = dois((ddd * 71) % 100) + dois((ddd * 89) % 100);
      const formatos = [
        `(${ddd}) 9${a}-${b}`,
        `${ddd} 9${a} ${b}`,
        `${ddd}9${a}${b}`,
        `+55 ${ddd} 9${a}-${b}`,
        `+55${ddd}9${a}${b}`,
        `(${ddd}) ${a}-${b}`,
        `${ddd}.9${a}.${b}`,
      ];
      for (const fone of formatos) {
        const saida = mascararTexto(frases[ddd % frases.length](fone));
        // 11 dígitos colados também têm formato de CPF: o rótulo pode ser um ou outro.
        expect(saida, fone).toMatch(/\[(telefone|cpf)\]|^GET \/rest\/v1\/tabela$/);
        expect(saida, fone).not.toContain(b);
        conferidos += 1;
      }
    }
    expect(conferidos).toBe(89 * 7);
  });

  it("120 e-mails com nomes, pontos, sinais e domínios variados", () => {
    const nomes = ["maria", "joao.silva", "ana_paula", "c.souza+teste", "compras-01", "J.P"];
    const dominios = ["gmail.com", "empresa.com.br", "sicoob.coop.br", "x.io", "sub.dominio.org"];
    let conferidos = 0;
    for (let i = 0; i < 120; i += 1) {
      const email = `${nomes[i % nomes.length]}${i}@${dominios[i % dominios.length]}`;
      const saida = mascararTexto(frases[i % frases.length](email));
      expect(saida, email).not.toContain("@");
      expect(saida, email).toMatch(/\[email\]|^GET \/rest\/v1\/tabela$/);
      conferidos += 1;
    }
    expect(conferidos).toBe(120);
  });

  it("vários dados na mesma frase", () => {
    expect(mascararTexto("cliente ana@x.com, cpf 111.222.333-44, fone (62) 99999-8888, fim")).toBe(
      "cliente [email], cpf [cpf], fone [telefone], fim"
    );
  });
});

describe("bateria de cenários: texto técnico fica intacto", () => {
  const intactos: string[] = [
    "TypeError: Cannot read properties of undefined (reading 'map')",
    "ChunkLoadError: Loading chunk 482 failed.",
    "at render (https://www.promogifts.com.br/assets/index-a1b2c3d4.js:1:234567)",
    "Request failed with status code 500",
    "pedido 4512 com 300 itens em 2026-12-25T12:31:40.994Z",
    "versão 11.27.0 do SDK, build 18.0.1",
    "CNPJ 12.345.678/0001-90 sem inscrição estadual",
    "total R$ 12.345,67 em 3 parcelas de R$ 4.115,22",
    "timeout de 30000ms excedido na rota /orcamentos/novo",
    "JSON inválido na posição 1024 de 2048",
    "commit 53dc37eab8f45f2ab9bd72a649530437bcfe7e10",
    "duração 0.35s, 100%, 1920x1080, porta 5432",
    'relation "public.product_variants" does not exist',
    'new row violates row-level security policy for table "quotes"',
  ];
  for (let i = 0; i < 100; i += 1) {
    const h = (n: number, t: number) =>
      ((i + 1) * n * 2654435761).toString(16).padStart(t, "0").slice(-t);
    intactos.push(
      `registro ${h(3, 8)}-${h(5, 4)}-4${h(7, 3)}-a${h(11, 3)}-${h(13, 12)} não existe`
    );
    intactos.push(`item ${i * 977 + 1} do lote ${i + 1}`);
  }

  it(`${intactos.length} frases sem dado de pessoa não mudam`, () => {
    for (const texto of intactos) expect(mascararTexto(texto), texto).toBe(texto);
  });
});

describe("mascararValor", () => {
  it("percorre objetos e listas", () => {
    expect(
      mascararValor({ a: "x@y.com", b: [{ c: "cpf 123.456.789-09" }], d: 7, e: null })
    ).toEqual({ a: "[email]", b: [{ c: "cpf [cpf]" }], d: 7, e: null });
  });

  it("corta o que está fundo demais em vez de deixar sair sem máscara", () => {
    let fundo: unknown = { email: "x@y.com" };
    for (let i = 0; i < 10; i += 1) fundo = { nivel: fundo };
    expect(JSON.stringify(mascararValor(fundo))).not.toContain("x@y.com");
  });

  it("não entra em laço com referência circular", () => {
    const a: Record<string, unknown> = { nome: "x@y.com" };
    a.eu = a;
    expect(JSON.stringify(mascararValor(a))).not.toContain("x@y.com");
  });
});

describe("semQueryString", () => {
  it("tira o filtro da chamada ao banco, onde vai nome de pessoa", () => {
    expect(
      semQueryString("https://p.supabase.co/rest/v1/colaboradores?nome=ilike.*maria*&select=*")
    ).toBe("https://p.supabase.co/rest/v1/colaboradores");
    expect(semQueryString("/clientes#aba=joao")).toBe("/clientes");
    expect(semQueryString("/sem-query")).toBe("/sem-query");
  });
});

describe("limparSpan", () => {
  it("tira a query do nome e dos atributos de endereço e descarta os de query", () => {
    const span = limparSpan({
      name: "GET https://p.supabase.co/rest/v1/colaboradores?nome=ilike.*maria*",
      attributes: {
        "url.full": "https://p.supabase.co/rest/v1/colaboradores?nome=ilike.*maria*",
        "url.query": "?nome=ilike.*maria*",
        "http.query": "nome=ilike.*maria*",
        "http.response.status_code": 200,
        "sentry.op": "http.client",
        observacao: "contato ana@x.com",
      },
    });
    expect(JSON.stringify(span)).not.toContain("maria");
    expect(JSON.stringify(span)).not.toContain("ana@x.com");
    expect(span.name).toBe("GET https://p.supabase.co/rest/v1/colaboradores");
    expect(span.attributes["http.response.status_code"]).toBe(200);
    expect(span.attributes["sentry.op"]).toBe("http.client");
  });
});

describe("criarTetoPorSessao", () => {
  it("laço de erro: 1.000 vezes o mesmo erro, saem 2", () => {
    const cabe = criarTetoPorSessao();
    let enviados = 0;
    for (let i = 0; i < 1000; i += 1) if (cabe("TypeError|x is undefined")) enviados += 1;
    expect(enviados).toBe(2);
  });

  it("tempestade de erros diferentes: 1.000 na mesma hora, saem 20", () => {
    const cabe = criarTetoPorSessao();
    let enviados = 0;
    for (let i = 0; i < 1000; i += 1) if (cabe(`Error|falha no item ${i}`)) enviados += 1;
    expect(enviados).toBe(20);
  });

  it("aba aberta o dia inteiro: a janela zera e erro novo volta a sair, erro repetido não", () => {
    let relogio = 0;
    const cabe = criarTetoPorSessao(20, 2, 3_600_000, () => relogio);
    expect(cabe("A")).toBe(true);
    expect(cabe("A")).toBe(true);
    for (let i = 0; i < 30; i += 1) cabe(`manha ${i}`);
    expect(cabe("novo de manhã")).toBe(false);
    relogio = 3_600_000;
    expect(cabe("novo à tarde")).toBe(true);
    expect(cabe("A")).toBe(false);
  });

  it("pior caso de um dia: 24 horas de erros sempre diferentes ficam em 480", () => {
    let relogio = 0;
    const cabe = criarTetoPorSessao(20, 2, 3_600_000, () => relogio);
    let enviados = 0;
    for (let minuto = 0; minuto < 24 * 60; minuto += 1) {
      relogio = minuto * 60_000;
      for (let i = 0; i < 5; i += 1) if (cabe(`e${minuto}-${i}`)) enviados += 1;
    }
    expect(enviados).toBe(480);
  });
});

describe("rótulo de tela na trilha e no span", () => {
  const clique = 'div.card > button.btn[aria-label="Excluir Maria da Silva"][title="João"]';

  it("tira o texto do atributo e mantém o caminho do elemento", () => {
    expect(semRotulos(clique)).toBe("div.card > button.btn[aria-label][title]");
    expect(limparTrilha({ category: "ui.click", message: clique })?.message).toBe(
      "div.card > button.btn[aria-label][title]"
    );
  });

  it("span de interação sai sem o nome", () => {
    const span = limparSpan({
      name: clique,
      attributes: { "browser.web_vital.lcp.element": 'img[alt="Foto de Ana Souza"]' },
    });
    expect(JSON.stringify(span)).not.toMatch(/Maria|João|Ana/);
  });
});

describe("usuário no span", () => {
  it("só o id sai", () => {
    const span = limparSpan({
      name: "x",
      attributes: { "user.id": "u1", "user.email": "ana@x.com", "user.name": "Ana Souza" },
    });
    expect(span.attributes).toEqual({ "user.id": "u1" });
  });
});

describe("limparTrilha", () => {
  it("descarta o console", () => {
    expect(limparTrilha({ category: "console", message: "cliente Maria" })).toBeNull();
  });

  it("tira o filtro das chamadas e da navegação", () => {
    const chamada = limparTrilha({
      category: "fetch",
      data: { url: "https://p.supabase.co/rest/v1/clientes?nome=ilike.*maria*", status_code: 500 },
    });
    expect(chamada?.data).toEqual({
      url: "https://p.supabase.co/rest/v1/clientes",
      status_code: 500,
    });
    const rota = limparTrilha({ category: "navigation", data: { from: "/a?q=maria", to: "/b#x" } });
    expect(rota?.data).toEqual({ from: "/a", to: "/b" });
  });
});

describe("limparEvento", () => {
  it("nada de pessoa sai em nenhum campo do evento", () => {
    const evento = limparEvento({
      message: "falha de ana@x.com",
      transaction: "/clientes?nome=maria",
      logentry: { message: "x", params: ["ana@x.com"] },
      extra: { nota: "cpf 123.456.789-09" },
      contexts: { react: { componentStack: "de ana@x.com" } },
      tags: { quem: "ana@x.com" },
      user: { id: "u1", email: "ana@x.com", ip_address: "1.2.3.4" },
      request: {
        url: "https://app/x?nome=maria",
        query_string: "nome=maria",
        cookies: { s: "maria" },
        data: { nome: "maria" },
        headers: { "User-Agent": "nav", Referer: "https://app/?nome=maria" },
      },
      breadcrumbs: [
        { category: "console", message: "maria" },
        { category: "app", message: "ana@x.com" },
      ],
      exception: {
        values: [
          {
            type: "Error",
            value: "Key (nome)=(maria) already exists",
            mechanism: { data: { d: "ana@x.com" } },
          },
        ],
      },
    });
    const tudo = JSON.stringify(evento);
    for (const dado of ["maria", "ana@x.com", "123.456", "1.2.3.4"]) {
      expect(tudo, dado).not.toContain(dado);
    }
    expect(evento.user).toEqual({ id: "u1" });
    expect(evento.request).toEqual({ url: "https://app/x", headers: { "User-Agent": "nav" } });
    expect(evento.breadcrumbs).toHaveLength(1);
  });

  it("assinatura usa o erro, ou a mensagem quando não há exceção", () => {
    expect(assinaturaDoEvento({ exception: { values: [{ type: "E", value: "x" }] } })).toBe("E|x");
    expect(assinaturaDoEvento({ message: "aviso" })).toBe("aviso");
  });
});

describe("linha do banco e objeto lançado", () => {
  it("esconde a linha que o Postgres copia no erro", () => {
    expect(mascararTexto("Failing row contains (7, Maria Silva, null).")).toBe(
      "Failing row contains ([valor])."
    );
  });

  it("do objeto copiado pelo SDK só saem código e mensagem", () => {
    const evento = limparEvento({
      extra: { __serialized__: { code: "23505", message: "duplicado", nome: "Maria Silva" } },
    });
    expect(evento.extra).toEqual({
      __serialized__: { code: "23505", message: "duplicado" },
    });
  });
});

describe("segunda passada", () => {
  it("(2)(3) span e clique sem rótulo e sem dado do usuário", () => {
    const clique = 'button[aria-label="Excluir Maria"][name="Ana"][alt="João"][title="Rui';
    expect(limparTrilha({ category: "ui.click", message: clique })?.message).not.toMatch(
      /Maria|Ana|João|Rui/
    );
    const span = limparSpan({
      name: clique,
      attributes: {
        "user.id": "u1",
        "user.name": "Maria",
        "user.ip_address": "1.2.3.4",
        elemento: clique,
      },
    });
    expect(JSON.stringify(span)).not.toMatch(/Maria|Ana|João|Rui|1\.2\.3\.4/);
    expect(span.attributes["user.id"]).toBe("u1");
  });

  it("(4) objeto lançado: só code e message", () => {
    const evento = limparEvento({
      extra: { __serialized__: { code: "X", message: "m", details: "Maria" } },
    });
    expect(evento.extra).toEqual({ __serialized__: { code: "X", message: "m" } });
  });

  it("(5) linha do banco e nome de arquivo", () => {
    expect(mascararTexto("Failing row contains (1, Maria\nSilva, null).")).toBe(
      "Failing row contains ([valor])."
    );
    expect(
      mascararTexto(
        "GET https://p.supabase.co/storage/v1/object/sign/docs/7/Contrato%20Maria.pdf?token=abc 404"
      )
    ).toBe("GET https://p.supabase.co/storage/v1/object/sign/docs/[arquivo] 404");
    expect(mascararTexto("/storage/v1/object/fotos/maria-silva")).toBe(
      "/storage/v1/object/fotos/[arquivo]"
    );
    expect(mascararTexto("Falha no upload: Contrato de Maria Silva.pdf")).toBe(
      "Falha no upload: [arquivo].pdf"
    );
    expect(mascararTexto("erro em 123/rg_maria.JPG agora")).not.toContain("maria");
  });

  it("(6) sem Referer e sem query string", () => {
    const evento = limparEvento({
      request: { url: "https://a/x?q=maria", headers: { Referer: "https://a/?q=maria" } },
      message:
        "GET https://p.supabase.co/rest/v1/c?or=(nome.ilike.*maria*,x.eq.1) falhou em /busca?q=maria#maria",
    });
    expect(JSON.stringify(evento)).not.toContain("maria");
    expect(evento.message).toBe("GET https://p.supabase.co/rest/v1/c falhou em /busca");
    const span = limparSpan({
      name: "x",
      attributes: { "http.request.header.referer": ["https://a/?q=maria"] },
    });
    expect(span.attributes).toEqual({});
  });

  it("(6) query não codificada, com espaço, sai inteira", () => {
    expect(mascararTexto("GET /rest/v1/c?nome=eq.Maria Silva&select=* falhou")).toBe(
      "GET /rest/v1/c falhou"
    );
  });

  it("(7) token e senha escondidos em extra e contexts", () => {
    const evento = limparEvento({
      extra: {
        token: "abc123",
        dados: { senha: "abc123", Password: "abc123", access_token: "abc123" },
      },
      contexts: { sessao: { refresh_token: "abc123" } },
    });
    expect(JSON.stringify(evento)).not.toContain("abc123");
  });

  it("(8) o teto vale para captureMessage", () => {
    const cabe = criarTetoPorSessao();
    const repetidos = Array.from({ length: 100 }, () =>
      cabe(assinaturaDoEvento({ message: "aviso" }))
    );
    expect(repetidos.filter(Boolean)).toHaveLength(2);
    const distintos = Array.from({ length: 100 }, (_, i) =>
      cabe(assinaturaDoEvento({ message: `aviso ${i}` }))
    );
    expect(distintos.filter(Boolean)).toHaveLength(18);
  });
});
