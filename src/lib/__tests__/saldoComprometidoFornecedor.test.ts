/**
 * Contrato da migration que corrige o credito comprometido do fornecedor.
 *
 * Defeito medido em producao (02/12/2026): recalculate_saldo_comprometido somava
 * pedidos apenas nos status 'pendente'/'aprovado'/'enviado'/'em_transito', entao o
 * recebimento (recebimentoHelpers.ts:114-118 grava 'entregue'/'parcial') tirava a
 * divida do comprometido sem exigir pagamento nenhum -- 24 pedidos 'entregue',
 * R$ 206.630,00, nenhum com linha em pagamentos. E somava os pagamentos em aberto
 * sem olhar pagamentos.pedido_id, contando a mesma divida duas vezes quando o pedido
 * ainda estava aberto (PED-2026-3002 + PAG-2026-4002, R$ 11.400,00 cada).
 *
 * O apply da migration acontece no merge para a main (GitHub App do Supabase), fora
 * do alcance do Vitest. O que da para travar aqui e o contrato do ARQUIVO: que ele e
 * a ultima definicao da funcao, que as duas invariantes estao no corpo, que ele e
 * idempotente, que prova o que diz criar e que nao corrige dado de credito gravado.
 * Le as migrations na mesma ordem de aplicacao do banco, como
 * src/lib/__tests__/statusTransitionsBanco.test.ts.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATIONS_DIR = resolve(process.cwd(), 'supabase/migrations');
const ARQUIVO = '20261204021000_saldo_comprometido_fornecedor.sql';
const MARCADOR =
  'CREATE OR REPLACE FUNCTION public.recalculate_saldo_comprometido(p_fornecedor_id uuid)';

function migrations(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((nome) => nome.endsWith('.sql'))
    .sort();
}

/** Ultima migration, na ordem de aplicacao, que define a funcao. */
function ultimaQueDefine(): string {
  const arquivos = migrations();
  for (let i = arquivos.length - 1; i >= 0; i--) {
    if (readFileSync(join(MIGRATIONS_DIR, arquivos[i]), 'utf8').includes(MARCADOR)) return arquivos[i];
  }
  throw new Error('nenhuma migration define recalculate_saldo_comprometido(uuid)');
}

/** Corpo da funcao (entre os delimitadores $function$) dentro do arquivo. */
function corpoDaFuncao(sql: string): string {
  const inicio = sql.indexOf(MARCADOR);
  const corpoInicio = sql.indexOf('AS $function$', inicio);
  const fim = sql.indexOf('$function$;', corpoInicio);
  if (inicio < 0 || corpoInicio < 0 || fim < 0) {
    throw new Error(`${ARQUIVO}: corpo de recalculate_saldo_comprometido sem delimitador $function$`);
  }
  return sql.slice(corpoInicio + 'AS $function$'.length, fim);
}

/** Le o arquivo so dentro do teste: arquivo ausente falha como assercao, nao na importacao. */
function lerArquivo(): string {
  return readFileSync(join(MIGRATIONS_DIR, ARQUIVO), 'utf8');
}

describe('migration do credito comprometido do fornecedor', () => {
  it('e a ultima definicao de recalculate_saldo_comprometido, senao o corpo antigo prevalece', () => {
    expect(ultimaQueDefine()).toBe(ARQUIVO);
  });

  it('nao filtra pedidos por status aberto: recebimento sem pagamento nao libera credito', () => {
    const corpo = corpoDaFuncao(lerArquivo());
    expect(corpo).not.toMatch(/'enviado'/);
    expect(corpo).not.toMatch(/'em_transito'/);
    // A unica exclusao permitida por status de pedido e o cancelado.
    expect(corpo).toMatch(/p\.status <> 'cancelado'/);
  });

  it('soma pagamento sem pedido apenas, senao a mesma divida conta duas vezes', () => {
    const corpo = corpoDaFuncao(lerArquivo());
    expect(corpo).toMatch(/pg\.pedido_id IS NULL/);
    // Pagamento vinculado entra como abatimento do pedido, nao como parcela somada.
    expect(corpo).toMatch(/pg\.pedido_id IS NOT NULL/);
    expect(corpo).toMatch(/GREATEST\(p\.valor_total - COALESCE\(liq\.liquidado, 0\), 0\)/);
  });

  it('e idempotente: nenhum DDL que quebre no segundo apply', () => {
    const ddlNaoIdempotente = lerArquivo()
      .split('\n')
      .filter((linha) => !linha.trimStart().startsWith('--'))
      .filter(
        (linha) =>
          /^\s*CREATE\s+(TABLE|TRIGGER|INDEX|POLICY|VIEW)\s/i.test(linha) ||
          /^\s*CREATE\s+FUNCTION\s/i.test(linha) ||
          /^\s*ALTER\s+TABLE\s+\S+\s+ADD\s+CONSTRAINT\s/i.test(linha),
      );
    expect(ddlNaoIdempotente).toEqual([]);
  });

  it('prova o que cria: bloco DO $prova$ que levanta excecao', () => {
    const sql = lerArquivo();
    expect(sql).toContain('DO $prova$');
    expect(sql.trimEnd().endsWith('$prova$;')).toBe(true);
    const prova = sql.slice(sql.indexOf('DO $prova$'));
    expect(prova.match(/RAISE EXCEPTION 'prova falhou/g)?.length ?? 0).toBeGreaterThanOrEqual(4);
    // Checa a funcao, as duas invariantes de corpo e os gatilhos que a alimentam.
    expect(prova).toContain("'public.recalculate_saldo_comprometido(uuid)'::regprocedure");
    expect(prova).toContain('trg_update_saldo_on_pedido');
    expect(prova).toContain('trg_update_saldo_on_pagamento');
  });

  it('nao corrige dado de credito gravado: nenhuma escrita fora do corpo da funcao', () => {
    const sql = lerArquivo();
    const foraDoCorpo = sql.replace(corpoDaFuncao(sql), '');
    const escritas = foraDoCorpo
      .split('\n')
      .filter((linha) => !linha.trimStart().startsWith('--'))
      .filter((linha) =>
        /\b(UPDATE|INSERT\s+INTO|DELETE\s+FROM)\s+(public\.)?(fornecedores|pedidos|pagamentos)\b/i.test(
          linha,
        ),
      );
    expect(escritas).toEqual([]);
  });

  it('versao unica: nenhuma outra migration com o mesmo timestamp', () => {
    const versao = ARQUIVO.slice(0, 14);
    expect(migrations().filter((nome) => nome.startsWith(versao))).toEqual([ARQUIVO]);
  });
});
