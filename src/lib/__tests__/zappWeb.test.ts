import { describe, it, expect } from "vitest";
import { buildZappConversaUrl, zappBaseUrl } from "@/lib/zappWeb";

describe("zappBaseUrl", () => {
  it("usa o endereco de producao quando VITE_ZAPP_URL nao esta definida", () => {
    expect(zappBaseUrl()).toBe("https://zapp-web-v2.vercel.app");
  });
});

describe("buildZappConversaUrl", () => {
  it("monta a rota da inbox com o telefone normalizado", () => {
    const url = buildZappConversaUrl("(11) 98765-4321");
    expect(url).toBe("https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511987654321&origem=supply");
  });

  it("nao duplica o 55 de um numero que ja vem com o pais", () => {
    expect(buildZappConversaUrl("5511987654321")).toContain("telefone=5511987654321");
  });

  it("aceita telefone fixo de 10 digitos", () => {
    expect(buildZappConversaUrl("1132654321")).toContain("telefone=551132654321");
  });

  it("inclui a origem no Supply quando informada", () => {
    const url = buildZappConversaUrl("11987654321", { ref: "f-123" });
    expect(url).toContain("ref=f-123");
  });

  it("omite ref quando nao informada", () => {
    expect(buildZappConversaUrl("11987654321")).not.toContain("ref=");
  });

  it("devolve null para numero incompleto", () => {
    expect(buildZappConversaUrl("4321")).toBeNull();
  });

  it("devolve null para vazio, null e undefined", () => {
    expect(buildZappConversaUrl("")).toBeNull();
    expect(buildZappConversaUrl(null)).toBeNull();
    expect(buildZappConversaUrl(undefined)).toBeNull();
  });

  it("devolve null para numero com digitos demais", () => {
    expect(buildZappConversaUrl("5511987654321999")).toBeNull();
  });

  it("leva o rascunho da mensagem para o campo de texto do Zapp", () => {
    const url = buildZappConversaUrl("11987654321", { texto: "Olá!\nRevisão da proposta" });
    expect(url).toContain("texto=Ol%C3%A1%21%0ARevis%C3%A3o+da+proposta");
  });

  it("omite texto vazio ou so com espacos", () => {
    expect(buildZappConversaUrl("11987654321", { texto: "   " })).not.toContain("texto=");
    expect(buildZappConversaUrl("11987654321", { texto: null })).not.toContain("texto=");
  });

  it("corta o rascunho no limite que o Zapp aceita", () => {
    const url = buildZappConversaUrl("11987654321", { texto: "a".repeat(2500) }) ?? "";
    const texto = new URL(url).searchParams.get("texto") ?? "";
    expect(texto).toHaveLength(2000);
  });
});
