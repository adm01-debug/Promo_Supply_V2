import { describe, it, expect } from "vitest";
import { buildHelloChamadaUrl, helloBaseUrl } from "@/lib/helloWeb";

describe("helloBaseUrl", () => {
  it("usa o endereco de producao quando VITE_HELLO_URL nao esta definida", () => {
    expect(helloBaseUrl()).toBe("https://hello-v3.vercel.app");
  });
});

describe("buildHelloChamadaUrl", () => {
  it("monta a rota da central com o telefone normalizado", () => {
    const url = buildHelloChamadaUrl("(11) 98765-4321");
    expect(url).toBe("https://hello-v3.vercel.app/calls?tel=5511987654321&origem=supply");
  });

  it("nao duplica o 55 de um numero que ja vem com o pais", () => {
    expect(buildHelloChamadaUrl("5511987654321")).toContain("tel=5511987654321");
  });

  it("aceita telefone fixo de 10 digitos", () => {
    expect(buildHelloChamadaUrl("1132654321")).toContain("tel=551132654321");
  });

  it("inclui a referencia da origem no Supply quando informada", () => {
    expect(buildHelloChamadaUrl("11987654321", { ref: "f-123" })).toContain("ref=f-123");
  });

  it("inclui o nome do contato com encode", () => {
    const url = buildHelloChamadaUrl("11987654321", { nome: "Alfa & Cia" });
    expect(url).toContain("nome=Alfa+%26+Cia");
  });

  it("omite ref e nome quando nao informados", () => {
    const url = buildHelloChamadaUrl("11987654321");
    expect(url).not.toContain("ref=");
    expect(url).not.toContain("nome=");
  });

  it("devolve null para numero incompleto", () => {
    expect(buildHelloChamadaUrl("4321")).toBeNull();
  });

  it("devolve null para vazio, null e undefined", () => {
    expect(buildHelloChamadaUrl("")).toBeNull();
    expect(buildHelloChamadaUrl(null)).toBeNull();
    expect(buildHelloChamadaUrl(undefined)).toBeNull();
  });

  it("devolve null para numero com digitos demais", () => {
    expect(buildHelloChamadaUrl("5511987654321999")).toBeNull();
  });
});
