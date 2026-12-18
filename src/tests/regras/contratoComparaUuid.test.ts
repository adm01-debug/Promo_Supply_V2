import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// QA J5-02 e o caso irmao que a varredura nao tinha nomeado. Dois gatilhos de
// `contracts` comparavam uuid com text e ABORTAVAM a transacao com 42883
// ("operator does not exist: uuid = text"), porque `contracts.supplier_id`,
// `pedidos.fornecedor_id` e `fornecedores.id` sao todos uuid:
//
//  - auto_calculate_delivery_penalty (trg_auto_penalty_on_late_delivery em
//    `pedidos`): `c.supplier_id = NEW.fornecedor_id::text`. O IF so entra quando
//    data_entrega > data_previsao, entao entrega no prazo funcionava e a ATRASADA
//    travava -- justamente a que deveria gerar multa.
//  - auto_block_low_score_supplier (trg_auto_block_low_score em `fornecedores`):
//    `c.supplier_id = NEW.id::text`, disparado quando `avaliacao` CAI. Como a
//    entrega atualiza a nota do fornecedor, uma entrega que baixa a nota tambem
//    abortava, mesmo SEM atraso.
//
// Como entrou: 20261128170000_contracts_supplier_id_uuid.sql ja havia corrigido a
// comparacao, e 20261128190000_notificacoes_tenant_por_empresa.sql reintroduziu o
// cast ao reescrever os corpos para acrescentar o filtro de tenant. Este guard
// existe para a terceira vez nao acontecer.
//
// As migrations aplicam em ordem de nome: quem manda e o ULTIMO arquivo que define
// cada funcao, e e esse que o teste olha.

const DIR = join(process.cwd(), 'supabase/migrations');
const ALVOS = ['auto_calculate_delivery_penalty', 'auto_block_low_score_supplier'];

function ultimaMigrationQueDefine(funcao: string): { arquivo: string; sql: string } {
  const arquivos = readdirSync(DIR)
    .filter((n) => n.endsWith('.sql'))
    .sort();
  let achado: { arquivo: string; sql: string } | null = null;
  for (const nome of arquivos) {
    const sql = readFileSync(join(DIR, nome), 'utf-8');
    if (new RegExp('function\\s+public\\.' + funcao + '\\s*\\(', 'i').test(sql)) {
      achado = { arquivo: nome, sql };
    }
  }
  if (!achado) throw new Error('nenhuma migration define ' + funcao);
  return achado;
}

/** Linhas de codigo, sem os comentarios `--`. */
const semComentarios = (sql: string) =>
  sql
    .split('\n')
    .filter((linha) => !linha.trimStart().startsWith('--'))
    .join('\n');

describe.each(ALVOS)('%s compara uuid com uuid (QA J5-02)', (funcao) => {
  const { arquivo, sql } = ultimaMigrationQueDefine(funcao);

  it('a definicao que vale nao tem o cast ::text na comparacao', () => {
    expect(semComentarios(sql), 'arquivo que vale: ' + arquivo).not.toMatch(
      /supplier_id\s*=\s*NEW\.[a-z_]+::text/i,
    );
  });

  it('a comparacao com contracts.supplier_id continua existindo (a regra nao foi desligada)', () => {
    expect(semComentarios(sql)).toMatch(/c\.supplier_id\s*=\s*NEW\.[a-z_]+\b/);
  });
});

describe('a migration prova no apply o que mudou (AGENTS.md)', () => {
  it('tem bloco DO de prova que levanta excecao', () => {
    const { sql } = ultimaMigrationQueDefine(ALVOS[0]);

    expect(sql).toMatch(/DO \$prova\$/);
    expect(sql).toMatch(/RAISE EXCEPTION/);
  });
});
