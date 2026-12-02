/**
 * Guarda de layout de `supabase/migrations/` e `supabase/rollbacks/`.
 *
 * Motivo (medido em 2026-12-02): o check "Supabase Preview" estava VERMELHO na
 * `main` com
 *   ERROR: duplicate key value violates unique constraint "schema_migrations_pkey"
 *   Key (version)=(20261126150000) already exists.
 * A causa nao era o banco: eram DOIS arquivos com o mesmo prefixo de versao em
 * `supabase/migrations/`. A versao e a chave primaria de
 * `supabase_migrations.schema_migrations`, entao qualquer replay (preview branch
 * ou `supabase db push`) tenta inserir a mesma versao duas vezes e aborta.
 *
 * Eram 3 colisoes:
 *   20261126150000  migration + o proprio arquivo de revert dela
 *   20261126151000  migration + o proprio arquivo de revert dela
 *   20261128170000  duas migrations legitimas com o mesmo timestamp
 *
 * As duas primeiras vinham de arquivo de rollback commitado dentro de
 * `migrations/` (commit 53abd53, 26/11). Esta suite reprova as tres situacoes
 * antes de chegarem a `main`.
 *
 * Roda no guards.yml pelo passo `node --test scripts/ci/*.unit.mjs`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(fileURLToPath(import.meta.url), '../../..');
const DIR_MIGRATIONS = join(RAIZ, 'supabase', 'migrations');
const DIR_ROLLBACKS = join(RAIZ, 'supabase', 'rollbacks');

const sql = (dir) => readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
/** Versao = o prefixo antes do primeiro `_`, que e a PK do ledger. */
const versao = (arquivo) => arquivo.split('_')[0];

test('cada migration tem versao unica (a versao e PK do ledger do Supabase)', () => {
  const porVersao = new Map();
  for (const f of sql(DIR_MIGRATIONS)) {
    const v = versao(f);
    if (!porVersao.has(v)) porVersao.set(v, []);
    porVersao.get(v).push(f);
  }
  const colisoes = [...porVersao.entries()]
    .filter(([, arquivos]) => arquivos.length > 1)
    .map(([v, arquivos]) => `${v}: ${arquivos.join(' + ')}`);

  assert.deepEqual(
    colisoes,
    [],
    'Duas migrations com a mesma versao quebram o replay do ledger ' +
      '(schema_migrations_pkey). Renomeie uma delas para um timestamp livre.',
  );
});

test('a versao de uma migration e um timestamp de 14 digitos', () => {
  const fora = sql(DIR_MIGRATIONS).filter((f) => !/^\d{14}_/.test(f));
  assert.deepEqual(fora, [], 'Nome de migration deve ser <14 digitos>_<slug>.sql');
});

test('arquivo de rollback nao pode morar em supabase/migrations/', () => {
  // Rollback dentro de migrations/ colide com a versao da propria migration e,
  // pior, seria APLICADO num replay, desfazendo o que a migration fez.
  const intrusos = sql(DIR_MIGRATIONS).filter((f) => /(^|_)(revert|rollback|revert_)/i.test(f));
  assert.deepEqual(
    intrusos,
    [],
    'Mova para supabase/rollbacks/: em migrations/ este arquivo colide na versao e seria reaplicado.',
  );
});

test('todo rollback aponta para uma migration que existe', () => {
  const versoes = new Set(sql(DIR_MIGRATIONS).map(versao));
  const orfaos = sql(DIR_ROLLBACKS).filter((f) => !versoes.has(versao(f)));
  assert.deepEqual(orfaos, [], 'Rollback sem a migration correspondente: versao errada no nome?');
});

test('rollback tem versao unica tambem', () => {
  const porVersao = new Map();
  for (const f of sql(DIR_ROLLBACKS)) {
    const v = versao(f);
    if (!porVersao.has(v)) porVersao.set(v, []);
    porVersao.get(v).push(f);
  }
  const colisoes = [...porVersao.entries()]
    .filter(([, a]) => a.length > 1)
    .map(([v, a]) => `${v}: ${a.join(' + ')}`);
  assert.deepEqual(colisoes, [], 'Dois rollbacks para a mesma versao: qual desfaz o que?');
});
