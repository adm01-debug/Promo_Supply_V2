import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = join(process.cwd(), "src");

function arquivosTsx(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivosTsx(caminho);
    return nome.endsWith(".tsx") ? [caminho] : [];
  });
}

describe("aria-describedby=dialog-desc aponta para um elemento real", () => {
  it("nenhum DialogContent declara dialog-desc sem o paragrafo correspondente", () => {
    const orfaos = arquivosTsx(raiz)
      .filter((caminho) => {
        const fonte = readFileSync(caminho, "utf8");
        return fonte.includes('aria-describedby="dialog-desc"') && !fonte.includes('id="dialog-desc"');
      })
      .map((caminho) => caminho.slice(raiz.length + 1).replace(/\\/g, "/"));

    expect(orfaos).toEqual([]);
  });
});
