import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validarLedger, compararProducao, corpoUtil, sha256, registrarNovas } from './ledger-drift.mjs';

const REF = 'abcdefghijklmnopqrst';
const LEDGER = 'supabase/migrations/ledger.json';

function fixtura({ arquivos = {}, semLedger = false, ref = REF } = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'ledger-drift-'));
  mkdirSync(join(raiz, 'supabase', 'migrations'), { recursive: true });
  writeFileSync(join(raiz, 'supabase', 'config.toml'), `project_id = "${REF}"\n`);
  for (const [nome, sql] of Object.entries(arquivos))
    writeFileSync(join(raiz, 'supabase', 'migrations', nome), sql);
  const migrations = Object.entries(arquivos).map(([arquivo, sql]) => ({
    arquivo,
    sha256: sha256(sql),
  }));
  if (!semLedger)
    writeFileSync(
      join(raiz, LEDGER),
      JSON.stringify(
        { confirm_project_ref: ref, migrations_dir: '.', config_toml: '../config.toml', migrations },
        null,
        2,
      ),
    );
  return { raiz, ledgerPath: LEDGER };
}

const A = '20260101000000_tabela_a.sql';
const B = '20260102000000_tabela_b.sql';
const SQL_A = 'create table public.a (id int);\n';
const SQL_B = 'create table public.b (id int);\n';

test('corpoUtil ignora comentarios e reconhece migration so com select 1', () => {
  assert.equal(corpoUtil('-- comentario\n/* bloco */\nselect 1;\n'), 'select 1;');
  assert.equal(corpoUtil('-- so comentario\n'), '');
  assert.notEqual(corpoUtil('create table public.a (id int); -- nota'), '');
});

test('ledger fechado e coerente sai ok', () => {
  const { raiz, ledgerPath } = fixtura({ arquivos: { [A]: SQL_A, [B]: SQL_B } });
  const rel = validarLedger({ raiz, ledgerPath });
  assert.equal(rel.ok, true);
  assert.deepEqual(rel.erros, []);
  assert.equal(rel.total_repo, 2);
});

test('migration fora do ledger reprova com ERRO fora_do_ledger', () => {
  const { raiz, ledgerPath } = fixtura({ arquivos: { [A]: SQL_A } });
  writeFileSync(join(raiz, 'supabase/migrations', B), SQL_B);
  const rel = validarLedger({ raiz, ledgerPath });
  assert.equal(rel.ok, false);
  assert.deepEqual(rel.fora_do_ledger, [B]);
  assert.ok(rel.erros.includes(`ERRO fora_do_ledger ${B}`));
});

test('migration reescrita depois de gravada reprova por imutabilidade', () => {
  const { raiz, ledgerPath } = fixtura({ arquivos: { [A]: SQL_A } });
  writeFileSync(join(raiz, 'supabase/migrations', A), `${SQL_A}-- linha acrescentada depois\n`);
  const rel = validarLedger({ raiz, ledgerPath });
  assert.deepEqual(rel.sha_divergente, [A]);
  assert.ok(rel.erros.some((e) => e.startsWith(`ERRO migration_imutavel ${A} sha esperado=`)));
});

test('linha do ledger sem arquivo e project_ref divergente reprovam', () => {
  const { raiz, ledgerPath } = fixtura({ arquivos: { [A]: SQL_A } });
  const ledger = JSON.parse(readFileSync(join(raiz, ledgerPath), 'utf8'));
  ledger.migrations.push({ arquivo: B, sha256: sha256(SQL_B) });
  ledger.confirm_project_ref = 'outroprojetoquenaoexiste';
  writeFileSync(join(raiz, ledgerPath), JSON.stringify(ledger));
  const rel = validarLedger({ raiz, ledgerPath });
  assert.deepEqual(rel.ledger_sem_arquivo, [B]);
  assert.ok(rel.erros.includes(`ERRO ledger_sem_arquivo ${B}`));
  assert.ok(rel.erros.some((e) => e.startsWith('ERRO project_ref_divergente')));
});

test('nome fora do padrao e migration vazia reprovam', () => {
  const { raiz, ledgerPath } = fixtura({
    arquivos: { '2026_tabela.sql': SQL_A, [B]: '-- apenas comentario\nselect 1;\n' },
  });
  const rel = validarLedger({ raiz, ledgerPath });
  assert.ok(rel.erros.some((e) => e.startsWith('ERRO data_invalida 2026_tabela.sql')));
  assert.ok(rel.erros.includes(`ERRO migration_vazia ${B}`));
});

test('compararProducao separa faltando_em_producao e aplicada_sem_arquivo', () => {
  const { raiz, ledgerPath } = fixtura({ arquivos: { [A]: SQL_A, [B]: SQL_B } });
  const rel = validarLedger({ raiz, ledgerPath });
  compararProducao(rel, [
    { version: '20260101000000', name: 'tabela_a' },
    { version: '20251231000000', name: 'so_no_banco' },
  ]);
  assert.deepEqual(rel.faltando_em_producao, ['20260102000000']);
  assert.deepEqual(rel.aplicada_sem_arquivo, ['20251231000000']);
  assert.equal(rel.ok, false);
  assert.ok(rel.erros.includes('ERRO faltando_em_producao 20260102000000'));
  assert.ok(rel.erros.includes('ERRO aplicada_sem_arquivo 20251231000000'));
});

test('compararProducao sai ok quando banco e repo tem as mesmas versoes', () => {
  const { raiz, ledgerPath } = fixtura({ arquivos: { [A]: SQL_A, [B]: SQL_B } });
  const rel = validarLedger({ raiz, ledgerPath });
  compararProducao(
    rel,
    [
      { version: '20260101000000', name: 'tabela_a' },
      { version: '20260102000000', name: 'tabela_b' },
    ],
    { projetoRemoto: REF },
  );
  assert.deepEqual(rel.faltando_em_producao, []);
  assert.deepEqual(rel.aplicada_sem_arquivo, []);
  assert.equal(rel.ok, true);
  assert.equal(rel.total_producao, 2);
});

test('registrarNovas acrescenta so o arquivo novo e preserva o sha do existente', () => {
  const { raiz, ledgerPath } = fixtura({ arquivos: { [A]: SQL_A } });
  writeFileSync(join(raiz, 'supabase/migrations', B), SQL_B);
  const novas = registrarNovas({ raiz, ledgerPath });
  assert.deepEqual(novas, [B]);
  const ledger = JSON.parse(readFileSync(join(raiz, ledgerPath), 'utf8'));
  assert.deepEqual(
    ledger.migrations.map((m) => m.arquivo),
    [A, B],
  );
  assert.equal(ledger.migrations.find((m) => m.arquivo === B).sha256, sha256(SQL_B));
  assert.equal(validarLedger({ raiz, ledgerPath }).ok, true);
});