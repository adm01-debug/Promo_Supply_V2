import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const fonte = readFileSync(
  join(process.cwd(), "src/components/compras/NovaSolicitacaoModal.tsx"),
  "utf-8",
);

describe("NovaSolicitacaoModal - rascunho protegido", () => {
  it("pede confirmacao antes de fechar com rascunho preenchido", () => {
    const bloco = fonte.slice(fonte.indexOf("const handleOpenChange"));
    expect(bloco).toMatch(/if \(!newOpen && temRascunho && !window\.confirm\(RASCUNHO_MSG\)\) return;/);
  });

  it("avisa o navegador na navegacao fora com rascunho", () => {
    expect(fonte).toMatch(/useUnsavedChangesWarning\(temRascunho, RASCUNHO_MSG\)/);
  });

  it("oferece descartar o rascunho explicitamente", () => {
    expect(fonte).toMatch(/const handleDescartarRascunho[\s\S]*localStorage\.removeItem\(RASCUNHO_KEY\)/);
    expect(fonte).toMatch(/onClick=\{handleDescartarRascunho\}/);
  });

  it("o selo RASCUNHO usa estado reativo, nao leitura direta do localStorage", () => {
    expect(fonte).not.toMatch(/\{localStorage\.getItem\('nova_solicitacao_draft'\) &&/);
    expect(fonte).toMatch(/\{temRascunho && \(/);
  });
});