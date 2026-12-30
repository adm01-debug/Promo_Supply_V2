import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * QA-073/074 -- "o controle de alcada nao existe na pratica", versao de 30/12/2026.
 *
 * A versao original deste arquivo travava `createWorkflow` no JS: sem regra e sem
 * gestor, a tela empilhava a solicitacao na DLQ e avisava que a compra seguia sem
 * aprovacao. Com a alcada por papel (migration 20270111173000) quem abre o fluxo,
 * escolhe a regra e resolve a delegacao passou a ser o banco -- nao existe mais
 * `if (!rule && !ccManagerId)` para empilhar na DLQ.
 *
 * O problema que o QA-073/074 descreve continua valendo e agora e resolvido no
 * banco: compra sem regra aplicavel abre fluxo com a etapa sem regra (rule_id
 * nulo), e o escalonamento acha essa etapa e avisa a gestao em vez de deixar a
 * solicitacao para tras sem rastro. O que se cobra aqui:
 *
 * 1. a tela nao abre fluxo por conta propria (nem orfao, nem duplicado);
 * 2. a auditoria da criacao nao depende do workflow;
 * 3. o banco trata a compra sem aprovador (a parte que sobrou para o SQL).
 */

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf-8");

describe("QA-073/074 -- compra sem regra nao some sem rastro", () => {
  const hook = ler("src/hooks/useApprovalWorkflow.ts");
  const solicitacoes = ler("src/features/solicitacoes/hooks/useSolicitacoes.ts");
  const migration = ler("supabase/migrations/20270111173000_alcada_de_compra_por_papel.sql");

  it("a tela pede ao banco que abra o fluxo em vez de montar a alcada", () => {
    expect(hook).toContain("supabase.rpc('alcada_reprocessar'");
    // O laco em JS que resolvia regra e delegacao na tela saiu.
    expect(hook).not.toContain("getEffectiveApprover");
  });

  it("a tela diz a consequencia quando o banco nao abre fluxo", () => {
    expect(hook).toContain("Nenhuma regra de aprova");
  });

  it("o banco avisa a gestao quando o fluxo fica sem para quem subir", () => {
    // Etapa sem regra entra na varredura: e ela que denuncia a compra sem aprovador.
    expect(migration).toContain("OR f.rule_id IS NULL");
    expect(migration).toContain("sem_para_quem");
    expect(migration).toContain("alcada_avisar_gestao");
  });

  it("o banco consulta a alcada uma vez por solicitacao, nao uma por aprovador", () => {
    // Uma unica chamada a RPC no caminho de abrir o fluxo.
    const trecho = hook.slice(hook.indexOf("const createWorkflow"), hook.indexOf("const approveStep"));
    expect(trecho.match(/supabase\.rpc\(/g)).toHaveLength(1);
  });
});

describe("QA-073/074 -- criacao de solicitacao sempre audita", () => {
  const solicitacoes = ler("src/features/solicitacoes/hooks/useSolicitacoes.ts");

  it("o log de auditoria nao depende do workflow", () => {
    const iAudit = solicitacoes.indexOf("auditHelpers.logCreate(");
    expect(iAudit).toBeGreaterThan(0);
    // A auditoria fica dentro de `if (solData)`, fora de qualquer bloco de fluxo.
    const antes = solicitacoes.slice(0, iAudit);
    const ultimoIf = antes.lastIndexOf("if (solData)");
    expect(ultimoIf).toBeGreaterThan(0);
  });

  it("a tela nao cria workflow pendente orfao na criacao", () => {
    // Quem abre o fluxo e o gatilho do banco; a tela so reprocessa por acao.
    expect(solicitacoes).not.toContain("createWorkflow(");
  });
});