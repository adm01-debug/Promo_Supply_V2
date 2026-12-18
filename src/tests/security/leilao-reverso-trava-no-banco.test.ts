/**
 * Regressão: as regras do leilão reverso têm de ficar no BANCO, não só na tela.
 *
 * Até a migration 20261204013000 a única barreira de "lance tem de ser menor que o melhor
 * atual" era src/components/licitacoes/ReverseAuctionRoom.tsx:53 (`val >= bestBid`) e :136
 * (botão disabled). O insert de src/hooks/useLicitacoes.ts:329 manda apenas tenant_id,
 * licitacao_id, fornecedor_id e valor_lance: por PostgREST, por aba desatualizada ou por
 * script o lance entrava, e `update_licitacao_best_bid` só deixava de atualizar o melhor --
 * ficava lance sujo em `licitacao_lances`. Não havia CHECK de valor > 0, nem validação de
 * `data_encerramento`, nem de status, e a tabela não estava na publication do realtime
 * (medido em produção, lmypcdfsrgfftzhxawao, em 02/12/2026).
 *
 * Este é um teste de TEXTO-FONTE: o que a migration cria vive no banco, e não há Postgres no
 * CI deste repo (`npm run test:rls` fala com produção e não roda aqui). O comportamento foi
 * validado à parte, num Postgres 16.15 descartável com réplica mínima das tabelas -- o
 * cabeçalho da migration registra os 20 casos. O que este teste garante é que nenhuma
 * migration/edição futura apague as travas sem ninguém perceber, e que a lista de status
 * aberta para lance continue IGUAL à que a tela chama de "ativas".
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const MIGRATION = resolve(
  process.cwd(),
  "supabase/migrations/20261204013000_regras_leilao_reverso_no_banco.sql",
);
const LISTA_ATIVAS = resolve(process.cwd(), "src/pages/licitacoes/Licitacoes.tsx");

const sql = readFileSync(MIGRATION, "utf8");
// Só o SQL: comentário de linha não é trava. Sem isso, a trava "existe" só porque está
// descrita no cabeçalho.
const corpo = sql
  .split("\n")
  .filter((linha) => !linha.trimStart().startsWith("--"))
  .join("\n");

describe("leilão reverso: regras no banco (20261204013000)", () => {
  it("cobra valor_lance > 0 por CHECK na tabela", () => {
    expect(corpo).toMatch(
      /ADD CONSTRAINT licitacao_lances_valor_lance_positivo\s+CHECK \(valor_lance > 0\)/,
    );
    // Validado, não NOT VALID: produção não tem linha fora da regra (0 de 17 lances).
    expect(corpo).not.toMatch(/licitacao_lances_valor_lance_positivo[\s\S]{0,120}NOT VALID/);
  });

  it("instala o gatilho de lance nas três portas de escrita de licitacao_lances", () => {
    expect(corpo).toContain("CREATE OR REPLACE FUNCTION public.guard_licitacao_lance()");
    expect(corpo).toMatch(
      /CREATE TRIGGER a1_guard_licitacao_lance\s+BEFORE INSERT OR UPDATE OR DELETE ON public\.licitacao_lances/,
    );
    // Sem o DROP a reexecução quebraria o apply (o merge aplica sozinho).
    expect(corpo).toContain(
      "DROP TRIGGER IF EXISTS a1_guard_licitacao_lance ON public.licitacao_lances",
    );
  });

  it("recusa lance que não melhora o melhor atual, sem confiar no cache de licitacoes", () => {
    // O teto é o menor valor já registrado no leilão, e não só current_best_bid.
    expect(corpo).toMatch(/least\(\s*v_licitacao\.current_best_bid,/);
    expect(corpo).toMatch(/min\(ll\.valor_lance\)\s+FROM public\.licitacao_lances ll/);
    // Sem lance nenhum, o teto é o valor estimado -- igual ao `current_best_bid ||
    // valor_estimado` de ReverseAuctionRoom.tsx:48.
    expect(corpo).toContain("nullif(v_licitacao.valor_estimado, 0)");
    expect(corpo).toMatch(/NEW\.valor_lance >= v_melhor/);
    // Lances simultâneos do mesmo leilão precisam ser serializados, senão os dois passam.
    expect(corpo).toMatch(/WHERE id = NEW\.licitacao_id\s+FOR UPDATE/);
  });

  it("recusa lance depois do encerramento e em licitação que não está aberta", () => {
    expect(corpo).toMatch(/now\(\) > v_licitacao\.data_encerramento/);
    expect(corpo).toMatch(/v_licitacao\.status NOT IN \('publicada', 'em_andamento'\)/);
  });

  it("usa a MESMA lista de status que a tela chama de ativas", () => {
    const tela = readFileSync(LISTA_ATIVAS, "utf8");
    // src/pages/licitacoes/Licitacoes.tsx:48 -> ativas: ['publicada','em_andamento']
    const match = tela.match(/ativas:[\s\S]{0,80}?\[([^\]]+)\]\.includes\(l\.status\)/);
    expect(match, "não achei a lista de licitações ativas na tela").not.toBeNull();
    const statusDaTela = [...match![1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
    const statusDaMigration = [
      ...corpo.matchAll(/v_licitacao\.status NOT IN \(([^)]+)\)/g),
    ].flatMap((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((s) => s[1]));
    expect(statusDaMigration.sort()).toEqual(statusDaTela);
  });

  it("torna o histórico de lance imutável para o usuário (senão a trava de INSERT se desfaz)", () => {
    expect(corpo).toMatch(/TG_OP = 'UPDATE'[\s\S]{0,400}RAISE EXCEPTION/);
    expect(corpo).toMatch(/TG_OP = 'DELETE'[\s\S]{0,600}RAISE EXCEPTION/);
    // A exclusão de licitação (useLicitacoes.ts:97) cascateia nos lances: na cascata o pai
    // já está invisível, e esse caso tem de passar.
    expect(corpo).toMatch(
      /EXISTS \(SELECT 1 FROM public\.licitacoes WHERE id = OLD\.licitacao_id\)/,
    );
    // service_role/postgres continuam podendo corrigir dado (mesmo padrão do guard de
    // pedido_itens, 20261203010000).
    expect(corpo).toMatch(/v_papel NOT IN \('authenticated', 'anon'\)/);
  });

  it("dá desempate por horário ao melhor lance e não grava mais só o NEW", () => {
    expect(corpo).toContain("CREATE OR REPLACE FUNCTION public.update_licitacao_best_bid()");
    expect(corpo).toMatch(
      /ORDER BY ll\.valor_lance ASC, ll\.created_at ASC, ll\.id ASC/,
    );
    // A versão antiga gravava NEW.valor_lance direto, sem critério de empate.
    expect(corpo).not.toMatch(
      /current_best_bid = NEW\.valor_lance/,
    );
  });

  it("põe licitacao_lances na publication do realtime, de forma idempotente", () => {
    expect(corpo).toContain("ALTER PUBLICATION supabase_realtime ADD TABLE public.licitacao_lances");
    expect(corpo).toMatch(
      /NOT EXISTS \(\s*SELECT 1 FROM pg_publication_tables[\s\S]{0,200}tablename = 'licitacao_lances'/,
    );
  });

  it("termina com bloco de prova que estoura se algo não foi criado", () => {
    expect(corpo).toContain("DO $prova$");
    const prova = corpo.slice(corpo.indexOf("DO $prova$"));
    for (const alvo of [
      "licitacao_lances_valor_lance_positivo",
      "guard_licitacao_lance",
      "a1_guard_licitacao_lance",
      "update_licitacao_best_bid",
      "supabase_realtime",
    ]) {
      expect(prova, `a prova não confere ${alvo}`).toContain(alvo);
    }
    expect((prova.match(/RAISE EXCEPTION/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });
});
