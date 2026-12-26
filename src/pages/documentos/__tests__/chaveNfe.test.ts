import { describe, expect, it } from "vitest";
import { motivoChaveNaoManifestavel } from "@/pages/documentos/chaveNfe";

// Digitos verificadores calculados por implementacao independente (modulo 11, pesos 2 a 9).
describe("motivoChaveNaoManifestavel", () => {
  it("aceita NF-e (modelo 55) com digito verificador correto", () => {
    expect(motivoChaveNaoManifestavel("35261212345678000190550010000001231000000012")).toBeNull();
  });

  it.each([
    ["35261212345678000190550010000001231000000013", /verificador/],
    ["35261212345678000190570010000001231000000010", /modelo 55/],
    ["35261212345678000190650010000001231000000015", /modelo 55/],
    ["123", /44 posições/],
  ])("recusa %s", (chave, motivo) => {
    expect(motivoChaveNaoManifestavel(chave)).toMatch(motivo);
  });
});
