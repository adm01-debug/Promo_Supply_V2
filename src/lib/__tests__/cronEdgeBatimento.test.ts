import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Todo cron que dispara uma edge precisa gravar batimento em
 * `public.cron_heartbeats`.
 *
 * `cron.job_run_details` NAO prova que a edge rodou: o `pg_net` devolve na hora,
 * entao o job fica `succeeded` mesmo com a edge em 500 ou sem ter sido chamada.
 * O unico registro duravel e `cron_heartbeats`, lido por `public.cron_watchdog()`
 * (job 123, a cada 15 min), que abre alerta HIGH quando o ultimo run deu erro ou
 * ficou velho demais.
 *
 * O vigia cruza batimento e run por
 * `j.jobname = h.job_name OR j.command ILIKE '%' || h.job_name || '%'`
 * (corpo de `cron_watchdog`, snapshot `contexto`). Por isso o nome gravado tem
 * de ser o **jobname do pg_cron** — nao o nome da edge — sempre que o comando do
 * job nao contiver o nome da edge, que e o caso dos jobs 112, 169 e 170
 * (`_invoke_xbz_sync`, `_invoke_sincronizar_singu`,
 * `_invoke_sincronizar_produtos_gifts`).
 */

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf-8");

/** edge → nome que o batimento tem de usar (jobname do pg_cron). */
const CRON_EDGES: Record<string, string> = {
  "sincronizar-produtos-gifts": "sincronizar-produtos-gifts",
  "sincronizar-cadastros-singu": "sincronizar-fornecedores-singu",
  "xbz-sync-pedidos": "xbz-sync-pedidos-30min",
  "eventos-despachante": "eventos-despachante-1min",
  "alert-dispatcher": "alert-dispatcher",
  "check-approval-escalations": "check-approval-escalations",
  "check-cotacao-followup": "check-cotacao-followup",
  "check-expiry-alerts": "check-expiry-alerts",
  "check-sla-alerts": "check-sla-alerts",
  "process-outbox": "process-outbox",
  "weekly-report": "weekly-report",
  "weekly-summary-report": "weekly-summary-report",
};

describe("cron que chama edge grava batimento em cron_heartbeats", () => {
  it.each(Object.keys(CRON_EDGES))("%s importa recordCronHeartbeat", (edge) => {
    const fonte = ler(`supabase/functions/${edge}/index.ts`);
    expect(fonte).toContain("recordCronHeartbeat");
    expect(fonte).toMatch(/from ["']\.\.\/_shared\/cronHealth\.ts["']/);
  });

  it.each(Object.entries(CRON_EDGES))(
    "%s grava o batimento com o nome %s",
    (edge, jobName) => {
      const fonte = ler(`supabase/functions/${edge}/index.ts`);
      expect(fonte).toContain(jobName);
    },
  );

  it("as tres sincronizacoes registram sucesso e erro em chamadas separadas", () => {
    for (const edge of [
      "sincronizar-produtos-gifts",
      "sincronizar-cadastros-singu",
      "xbz-sync-pedidos",
    ]) {
      const fonte = ler(`supabase/functions/${edge}/index.ts`);
      const chamadas = fonte.match(/recordCronHeartbeat\(/g) ?? [];
      // pelo menos um caminho de sucesso e um de erro
      expect(chamadas.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("o despachante decide sucesso ou erro pela resposta, numa chamada so", () => {
    const fonte = ler("supabase/functions/eventos-despachante/index.ts");
    expect(fonte).toContain("resposta.ok ? undefined :");
    expect(fonte).toContain("return resposta;");
  });

  it("nas duas copias de catalogo, rodada sem leitura conta como erro", () => {
    const gifts = ler("supabase/functions/sincronizar-produtos-gifts/index.ts");
    const singu = ler("supabase/functions/sincronizar-cadastros-singu/index.ts");
    expect(gifts).toContain('recordCronHeartbeat(supabase, JOB_CRON, "Nada lido do Gifts; espelho inalterado.")');
    expect(singu).toContain('recordCronHeartbeat(supabase, JOB_CRON, "Nada lido do Singu; espelho inalterado.")');
  });

  it("o xbz so grava batimento na rodada do cron", () => {
    const fonte = ler("supabase/functions/xbz-sync-pedidos/index.ts");
    expect(fonte).toContain("if (isCron) await recordCronHeartbeat(admin, JOB_CRON, message)");
    expect(fonte).toMatch(/if \(isCron\) \{[\s\S]{0,400}recordCronHeartbeat\(admin, JOB_CRON/);
  });

  /**
   * CodeQL js/stack-trace-exposure (#28, #29, #30, #35 e #36): a mensagem de
   * excecao crua de uma edge carrega SQL, nome de tabela, host e URL de servico
   * interno. Ela vai para o log, o batimento e a trilha -- nunca para o corpo da
   * resposta de 500.
   */
  it("edge de sincronizacao nao devolve a mensagem crua da excecao", () => {
    for (const edge of ["sincronizar-produtos-gifts", "sincronizar-cadastros-singu"]) {
      const fonte = ler(`supabase/functions/${edge}/index.ts`);
      expect(fonte).not.toContain("detalhe: mensagem");
      expect(fonte).toContain('return json({ error: "Sincronizacao falhou" }, 500, cors);');
    }
  });

  it("edge de diagnostico devolve erro fixo no 500", () => {
    // system-simulation monta a mensagem numa constante antes do JSON.
    expect(ler("supabase/functions/system-simulation/index.ts")).toContain(
      'const mensagemPublica = "Simulacao falhou; detalhe no log do servidor."',
    );
    for (const [edge, mensagem] of [
      ["run-audit", "Auditoria falhou; detalhe no log do servidor."],
      ["external-db-bridge", "Internal server error"],
    ]) {
      const fonte = ler(`supabase/functions/${edge}/index.ts`);
      expect(fonte).toContain(`JSON.stringify({ error: "${mensagem}" })`);
    }
  });
});
