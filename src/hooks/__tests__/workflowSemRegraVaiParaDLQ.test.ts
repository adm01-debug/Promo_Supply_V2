import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * QA-073/074 — "o controle de alçada não existe na prática".
 *
 * A cadeia real é: `useSolicitacoes.criar` chama `createWorkflow`, que precisa de
 * uma `approval_rules` aplicável OU de um `manager_id` no centro de custo. Sem
 * nenhum dos dois, `createWorkflow` fazia `toast.error` + `return null` **seco**:
 *
 * - era o único caminho de falha que NÃO ia para a DLQ (todos os outros passam
 *   por `pushToDLQ` no `catch`);
 * - a solicitação já estava criada e seguia sem workflow nenhum;
 * - e aí aprovar a cotação promovia a solicitação direto, porque o trigger só
 *   se protege de workflow **existente e não aprovado**.
 *
 * Resultado: nenhuma alçada, nenhum rastro, nenhuma fila para reprocessar. Este
 * teste trava as duas correções que não dependem de decisão de negócio.
 */

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf-8");

describe("QA-073/074 — falha de alçada fica recuperável", () => {
  const fonte = ler("src/hooks/useApprovalWorkflow.ts");

  it("sem regra e sem gestor, o item vai para a DLQ em vez de sumir", () => {
    const i = fonte.indexOf("if (!rule && !ccManagerId) {");
    expect(i).toBeGreaterThan(0);
    const bloco = fonte.slice(i, i + 1200);
    expect(bloco).toContain("pushToDLQ('create_workflow'");
    expect(bloco).toContain("if (!fromDLQ)");
  });

  it("o aviso diz a consequencia, nao so o motivo tecnico", () => {
    expect(fonte).toContain("A solicitação segue SEM aprovação de alçada");
  });

  it("o retry pela DLQ nao reenfileira o mesmo item (fromDLQ respeitado)", () => {
    const i = fonte.indexOf("if (!rule && !ccManagerId) {");
    const bloco = fonte.slice(i, i + 1200);
    const posGuarda = bloco.indexOf("if (!fromDLQ)");
    const posPush = bloco.indexOf("pushToDLQ");
    expect(posGuarda).toBeGreaterThan(0);
    expect(posPush).toBeGreaterThan(posGuarda);
  });

  it("a falha tambem fica no log, com a solicitacao identificada", () => {
    const i = fonte.indexOf("if (!rule && !ccManagerId) {");
    const bloco = fonte.slice(i, i + 1200);
    expect(bloco).toContain("logger.error(");
    expect(bloco).toContain("solicitacaoId, valor, categoriaId");
  });
});

describe("QA-073/074 — criacao de solicitacao sempre audita", () => {
  const fonte = ler("src/features/solicitacoes/hooks/useSolicitacoes.ts");

  it("o log de auditoria saiu de dentro do if do workflow", () => {
    const iWorkflow = fonte.indexOf("await createWorkflow(solData.id");
    const iAudit = fonte.indexOf("auditHelpers.logCreate(");
    expect(iWorkflow).toBeGreaterThan(0);
    expect(iAudit).toBeGreaterThan(iWorkflow);
    // O `if` que guarda a auditoria agora e' só `if (solData)`.
    const antes = fonte.slice(0, iAudit);
    const ultimoIf = antes.lastIndexOf("if (");
    expect(fonte.slice(ultimoIf, ultimoIf + 20)).toContain("if (solData)");
  });

  it("solicitacao auto-aprovada nao cria workflow pendente orfao", () => {
    expect(fonte).toContain("&& !autoAprovada) {");
  });
});
