import { describe, expect, it } from "vitest";

import { resolverDestinoNotificacao, idsDoMesmoCaminho } from "../destinoNotificacao";

const HOST = "promo-supply-v2.vercel.app";

describe("resolverDestinoNotificacao (QA-032/033)", () => {
  it("caminho relativo vira navegacao interna (era 100% dos links em producao)", () => {
    // Medido em 2026-12-01: 149 de 149 action_url sao relativos.
    expect(resolverDestinoNotificacao("/aprovacoes", HOST)).toEqual({
      tipo: "interno",
      path: "/aprovacoes",
    });
    expect(resolverDestinoNotificacao("/pedidos/123?aba=itens#nf", HOST)).toEqual({
      tipo: "interno",
      path: "/pedidos/123?aba=itens#nf",
    });
  });

  it("vazio, nulo e espaco em branco nao viram destino nenhum", () => {
    expect(resolverDestinoNotificacao(null, HOST)).toBeNull();
    expect(resolverDestinoNotificacao(undefined, HOST)).toBeNull();
    expect(resolverDestinoNotificacao("", HOST)).toBeNull();
    expect(resolverDestinoNotificacao("   ", HOST)).toBeNull();
  });

  it("URL absoluta do proprio host navega por dentro, sem abrir aba", () => {
    expect(resolverDestinoNotificacao(`https://${HOST}/aprovacoes?x=1`, HOST)).toEqual({
      tipo: "interno",
      path: "/aprovacoes?x=1",
    });
  });

  it("host de fora e bloqueado (antes qualquer https passava)", () => {
    const r = resolverDestinoNotificacao("https://evil.example.com/pix", HOST);
    expect(r?.tipo).toBe("bloqueado");
    if (r?.tipo === "bloqueado") expect(r.motivo).toContain("evil.example.com");
  });

  it("protocolo perigoso continua bloqueado", () => {
    for (const mau of ["javascript:alert(1)", "data:text/html,<script>", "vbscript:msgbox", "file:///etc/passwd"]) {
      const r = resolverDestinoNotificacao(mau, HOST);
      expect(r?.tipo, mau).toBe("bloqueado");
    }
  });

  it("URL relativa de protocolo (//host) nao passa por interna", () => {
    const r = resolverDestinoNotificacao("//evil.example.com/x", HOST);
    expect(r?.tipo).toBe("bloqueado");
    if (r?.tipo === "bloqueado") expect(r.motivo).toContain("//");
  });

  it("texto que nao e caminho nem URL e bloqueado, nao navegado", () => {
    const r = resolverDestinoNotificacao("aprovacoes", HOST);
    expect(r?.tipo).toBe("bloqueado");
  });

  it("sem host do app, absoluta do mesmo dominio nao e confundida com interna", () => {
    const r = resolverDestinoNotificacao(`https://${HOST}/x`, "");
    expect(r?.tipo).toBe("bloqueado");
  });
});

describe("idsDoMesmoCaminho", () => {
  const A = "4fc7b2cf-d695-4c88-8866-3d9a8b2a0146";
  const B = "3e51fead-c206-40d1-8a7b-c69ce3bad3a5";

  it("junta ids repetidos do mesmo caminho, inclusive absoluta do proprio host", () => {
    const doHost = idsDoMesmoCaminho(
      [`/pedidos?id=${A}`, `/pedidos?id=${A}`, `https://${HOST}/pedidos?id=${B}`],
      "/pedidos",
      { hostDoApp: HOST },
    );
    expect(doHost?.sort()).toEqual([A, B].sort());

    const semHost = idsDoMesmoCaminho([`/pedidos?id=${A}`, `/pedidos?id=${A}`, `/pedidos?id=${B}`], "/pedidos");
    expect(semHost?.sort()).toEqual([A, B].sort());
  });

  it("ignora outros caminhos e URLs bloqueadas", () => {
    expect(idsDoMesmoCaminho(["/pedidos?id=1", "/contratos?status=expiring", "http://evil.example/pedidos?id=9"], "/pedidos"))
      .toEqual(["1"]);
  });

  it("devolve null quando nao ha recorte possivel", () => {
    expect(idsDoMesmoCaminho([], "/pedidos")).toBeNull();
    expect(idsDoMesmoCaminho(["/pedidos"], "/pedidos")).toBeNull();
    const muitos = Array.from({ length: 30 }, (_, i) => `/pedidos?id=${i}`);
    expect(idsDoMesmoCaminho(muitos, "/pedidos", { limite: 25 })).toBeNull();
  });
});
