import { describe, expect, it } from "vitest";
import { mensagemArquivoGrande, TAMANHO_MAXIMO_NOTA_BYTES } from "../limiteArquivoFiscal";

const MB = 1024 * 1024;

describe("limite de tamanho da nota fiscal (J7-24)", () => {
  it("aceita arquivo exatamente no limite da edge", () => {
    expect(mensagemArquivoGrande(TAMANHO_MAXIMO_NOTA_BYTES)).toBeNull();
  });

  it("recusa um byte acima do limite", () => {
    expect(mensagemArquivoGrande(TAMANHO_MAXIMO_NOTA_BYTES + 1)).not.toBeNull();
  });

  it("recusa PDF de 40 MB e diz o tamanho e o limite", () => {
    const mensagem = mensagemArquivoGrande(40 * MB);
    expect(mensagem).toContain("40.0 MB");
    expect(mensagem).toContain("10 MB");
    expect(mensagem).toContain("XML");
  });

  it("aceita arquivo pequeno", () => {
    expect(mensagemArquivoGrande(120 * 1024)).toBeNull();
  });

  it("tamanho desconhecido nao e recusado como arquivo grande", () => {
    expect(mensagemArquivoGrande(Number.NaN)).toBeNull();
    expect(mensagemArquivoGrande(undefined as unknown as number)).toBeNull();
    expect(mensagemArquivoGrande(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("mostra uma casa decimal no tamanho recusado", () => {
    expect(mensagemArquivoGrande(Math.round(11.4 * MB))).toContain("11.4 MB");
  });
});
