import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// A edge `workflow-engine` termina com `throw new Error('Validation error: Invalid
// action')`. Toda acao declarada no WorkflowContract e aceita pelo Zod e chega ao
// handler; se o handler nao a trata, o chamador recebe erro de validacao para um
// payload valido. Era o caso de `approve_step`, declarada em
// _shared/contracts.ts:32-39 e ausente de workflow-engine/index.ts.
//
// Este guard vale para qualquer acao futura: declarar no contrato sem tratar no
// handler reprova aqui.

const RAIZ = process.cwd();
const contrato = readFileSync(join(RAIZ, 'supabase/functions/_shared/contracts.ts'), 'utf-8');
const handler = readFileSync(join(RAIZ, 'supabase/functions/workflow-engine/index.ts'), 'utf-8');

/** Acoes do WorkflowContract, lidas do bloco do discriminatedUnion. */
function acoesDoContrato(): string[] {
  const inicio = contrato.indexOf('export const WorkflowContract');
  expect(inicio).toBeGreaterThan(-1);
  const fim = contrato.indexOf('export const', inicio + 1);
  const bloco = contrato.slice(inicio, fim === -1 ? undefined : fim);
  return [...bloco.matchAll(/action:\s*z\.literal\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
}

describe('workflow-engine trata toda acao que o contrato declara', () => {
  it('o contrato declara pelo menos as tres acoes conhecidas', () => {
    const acoes = acoesDoContrato();

    expect(acoes).toContain('start_workflow');
    expect(acoes).toContain('submit_decision');
    expect(acoes).toContain('approve_step');
  });

  it('nenhuma acao do contrato fica sem ramo no handler', () => {
    const semTratamento = acoesDoContrato().filter(
      (acao) => !handler.includes("action === '" + acao + "'"),
    );

    expect(semTratamento).toEqual([]);
  });
});
