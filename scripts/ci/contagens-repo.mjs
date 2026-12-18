#!/usr/bin/env node
/**
 * Contagens do repositorio, medidas na hora — nunca escritas a mao num documento.
 *
 * Por que existe: o `AGENTS.md` carregava, em PROSA, o numero de migrations
 * (`sao 477 migrations hoje`), o numero de workflows (`Sao **16** workflows`) e as
 * ocorrencias dos padroes perigosos em `supabase/migrations/*.sql`. O
 * `check-agents-md-integrity.mjs` cobra esses numeros contra o checkout, entao TODA
 * PR que adicionava uma migration era obrigada a editar a MESMA linha do
 * `AGENTS.md`. Resultado medido em 09/12/2026: as 6 PRs em conflito do repositorio
 * (#972, #916, #873, #872, #918, #867) tinham o `AGENTS.md` como UNICO arquivo em
 * conflito (`git merge-tree --write-tree --name-only origin/main <pr>`, 6 de 6).
 * Duas PRs que nao se tocam colidiam porque as duas tinham de reescrever o mesmo
 * numero.
 *
 * E os numeros apodreciam de todo jeito: medido no mesmo dia, o `AGENTS.md` dizia
 * 106 `CREATE TABLE` sem `IF NOT EXISTS` (eram 117) e 90 `DELETE FROM` (eram 96).
 *
 * A saida deste script e a fonte: o `AGENTS.md` aponta para ca em vez de guardar o
 * numero, e o guard de integridade aceita essa delegacao. Numero que nao esta
 * versionado nao colide, e nao pode ficar velho.
 *
 * Uso: `npm run contagens` (humano) · `node scripts/ci/contagens-repo.mjs --json`.
 * Tudo offline, so leitura do checkout.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MIGRATIONS_DIR = 'supabase/migrations';
export const WORKFLOWS_DIR = '.github/workflows';
export const FUNCTIONS_DIR = 'supabase/functions';
export const CONFIG_TOML = 'supabase/config.toml';

/** Arquivos `.sql` de um diretorio, ordenados; [] quando o diretorio nao existe. */
export function arquivosSql(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
}

/** Arquivos de workflow (`.yml`/`.yaml`), ordenados; [] quando o diretorio nao existe. */
export function arquivosDeWorkflow(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml')).sort();
}

/**
 * Pastas de `supabase/functions/`: quantas existem e quantas sao funcao de
 * verdade (tem `index.ts`). `_shared` e `tests` sao pasta sem `index.ts`.
 */
export function pastasDeEdge(dir) {
  if (!existsSync(dir)) return { pastas: 0, funcoes: 0 };
  const pastas = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const funcoes = pastas.filter((d) => existsSync(join(dir, d.name, 'index.ts')));
  return { pastas: pastas.length, funcoes: funcoes.length };
}

/** Quantos blocos `[functions.*]` o `supabase/config.toml` declara. */
export function blocosDeConfigToml(arquivo) {
  if (!existsSync(arquivo)) return 0;
  return [...readFileSync(arquivo, 'utf8').matchAll(/^\[functions\.[a-z0-9-]+\]/gm)].length;
}

/**
 * Ocorrencias dos padroes que fazem reexecutar migration antiga ser perigoso.
 * Conta OCORRENCIAS, nao arquivos — e a mesma unidade da prosa que isto substitui
 * (`grep -ohiE` sobre `supabase/migrations/*.sql`).
 */
export function padroesPerigosos(textos) {
  let createTableSemIfNotExists = 0;
  let deleteFrom = 0;
  let dropTable = 0;
  for (const texto of textos) {
    for (const m of texto.matchAll(/create\s+table\s+(if\s+not\s+exists\s+)?/gi)) {
      if (!m[1]) createTableSemIfNotExists += 1;
    }
    deleteFrom += [...texto.matchAll(/delete\s+from/gi)].length;
    dropTable += [...texto.matchAll(/drop\s+table/gi)].length;
  }
  return { createTableSemIfNotExists, deleteFrom, dropTable };
}

/** Todas as contagens, lidas do checkout em `raiz`. */
export function contagens(raiz = '.') {
  const migrations = arquivosSql(join(raiz, MIGRATIONS_DIR));
  const workflows = arquivosDeWorkflow(join(raiz, WORKFLOWS_DIR));
  const textos = migrations.map((f) => readFileSync(join(raiz, MIGRATIONS_DIR, f), 'utf8'));
  const edge = pastasDeEdge(join(raiz, FUNCTIONS_DIR));
  return {
    migrations: migrations.length,
    workflows: workflows.length,
    edgePastas: edge.pastas,
    edgeFuncoes: edge.funcoes,
    configTomlBlocos: blocosDeConfigToml(join(raiz, CONFIG_TOML)),
    ...padroesPerigosos(textos),
  };
}

/** Bloco legivel por humano. */
export function formatar(c) {
  return [
    `migrations (${MIGRATIONS_DIR}/*.sql): ${c.migrations}`,
    `workflows (${WORKFLOWS_DIR}/*.yml): ${c.workflows}`,
    `pastas em ${FUNCTIONS_DIR}/: ${c.edgePastas} (${c.edgeFuncoes} com index.ts = funcao)`,
    `blocos [functions.*] em ${CONFIG_TOML}: ${c.configTomlBlocos}`,
    `CREATE TABLE sem IF NOT EXISTS (ocorrencias): ${c.createTableSemIfNotExists}`,
    `DELETE FROM (ocorrencias): ${c.deleteFrom}`,
    `DROP TABLE (ocorrencias): ${c.dropTable}`,
  ].join('\n');
}

// Executado direto (nao importado por um teste).
if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  const c = contagens(process.env.CONTAGENS_RAIZ || '.');
  console.log(process.argv.includes('--json') ? JSON.stringify(c, null, 2) : formatar(c));
}
