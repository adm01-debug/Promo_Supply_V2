#!/usr/bin/env node
/**
 * ledger-migrations — o repositorio continua sendo a verdade das migrations aplicadas.
 *
 * `supabase db push` roda fora deste repositorio, e ate hoje ninguem conferia o que ele
 * deixou para tras. O ledger (`migrations/ledger.json`) grava, por arquivo: a data em que
 * foi para a main e o sha256 do corpo. Este verificador reprova quando:
 *
 *   - `migration_fora_do_ledger <arquivo>` — um `.sql` em `supabase/migrations/` que o
 *     ledger nao conhece. A lista do ledger e fechada: toda migration vira linha no ledger.
 *   - `migration_vazia <arquivo>` — corpo vazio, so comentario, ou so `select 1`.
 *   - `project_ref_divergente` — `confirm_project_ref` do ledger nao e o `project_id` do
 *     `config.toml` do proprio repo: o lote nao pode ir para o projeto errado.
 *   - `aplicada_sem_sha <arquivo>` / `sha_divergente <arquivo>` — migration marcada como
 *     aplicada cujo `sha256` esta vazio ou nao bate com o arquivo atual.
 *   - `baseline_*` — quando existe `supabase/migrations/ledger-baseline.json` (gerado com
 *     `--baseline` contra a producao), o estado do repositorio e comparado com o banco:
 *       `baseline_so_no_banco`   versao aplicada na producao que nenhum arquivo do repo declara
 *                                (a baseline foi gravada antes de alguem apagar o arquivo);
 *       `baseline_falta_no_banco` arquivo com `aplicada_em` no ledger que a baseline nao lista
 *                                — o ledger mente sobre o banco e isso reprova;
 *     arquivo novo ainda sem `aplicada_em` NAO e divergencia: ele nasce na PR e vai ao banco
 *     com a aplicacao, quando o ledger recebe a data e o sha.
 *
 * Uso:
 *   node scripts/ci/ledger-migrations.mjs                       # confere supabase/migrations/ledger.json
 *   node scripts/ci/ledger-migrations.mjs --ledger <caminho>    # outro ledger
 *   node scripts/ci/ledger-migrations.mjs --baseline            # grava o estado real do banco
 *                                                               # em ledger-baseline.json (so leitura no banco)
 *
 * A baseline e gerada pelo dono do repositorio com SUPABASE_ACCESS_TOKEN e o token de
 * leitura do projeto; o CI so compara arquivos versionados, nunca fala com o banco.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const NOME_MIGRATION = /^(\d{14})_[A-Za-z0-9._-]+\.sql$/;
const LEDGER_PADRAO = 'supabase/migrations/ledger.json';
const BASELINE_PADRAO = 'supabase/migrations/ledger-baseline.json';
const REF_PROJETO = /^project_id\s*=\s*"([a-z0-9]{20})"/m;

const raiz = process.cwd();
const saida = [];
const reprovar = (codigo) => saida.push(codigo);

const args = process.argv.slice(2);
const arg = (nome, padrao) => {
  const i = args.indexOf(nome);
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao;
};
const ledgerPath = arg('--ledger', LEDGER_PADRAO);

function lerJson(caminho) {
  return JSON.parse(fs.readFileSync(path.resolve(raiz, caminho), 'utf8'));
}

function corpoUtil(texto) {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((l) => l.replace(/--.*$/, '').trim())
    .filter(Boolean)
    .join('\n');
}

if (args.includes('--baseline')) {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const ref = process.env.LEDGER_PROJECT_REF;
  if (!token || !ref) {
    console.error('ledger-migrations: --baseline exige SUPABASE_ACCESS_TOKEN e LEDGER_PROJECT_REF no ambiente');
    process.exit(2);
  }
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'select version, name from supabase_migrations.schema_migrations order by version',
    }),
  });
  if (!r.ok) {
    console.error(`ledger-migrations: falha lendo schema_migrations (${r.status})`);
    process.exit(2);
  }
  const banco = (await r.json()).map((l) => ({ version: l.version, name: l.name }));
  const baseline = {
    aviso: 'Estado real de supabase_migrations.schema_migrations. Gerado por scripts/ci/ledger-migrations.mjs --baseline.',
    projeto: ref,
    lido_em: new Date().toISOString(),
    total: banco.length,
    versoes: banco,
  };
  fs.writeFileSync(path.resolve(raiz, BASELINE_PADRAO), `${JSON.stringify(baseline, null, 2)}\n`);
  console.log(`ledger-migrations: baseline escrita com ${banco.length} versao(oes) de ${ref}`);
  process.exit(0);
}

const ledger = lerJson(ledgerPath);
const dirMigrations = path.resolve(path.resolve(raiz, ledgerPath), '..', ledger.migrations_dir ?? '.');
const configToml = path.resolve(path.resolve(raiz, ledgerPath), '..', ledger.config_toml ?? '../config.toml');

const arquivos = fs
  .readdirSync(dirMigrations)
  .filter((f) => f.endsWith('.sql'))
  .sort();

for (const arquivo of arquivos) {
  const m = NOME_MIGRATION.exec(arquivo);
  if (!m) {
    reprovar(`data_invalida ${arquivo} nome-fora-do-padrao`);
    continue;
  }
  const util = corpoUtil(fs.readFileSync(path.join(dirMigrations, arquivo), 'utf8'));
  if (!util || /^select\s+1\s*;?$/i.test(util)) reprovar(`migration_vazia ${arquivo}`);
}

{
  const texto = fs.existsSync(configToml) ? fs.readFileSync(configToml, 'utf8') : '';
  const ref = REF_PROJETO.exec(texto)?.[1];
  if (!ref) reprovar('project_ref_ausente config.toml-sem-project_id');
  else if (ref !== ledger.confirm_project_ref) reprovar(`project_ref_divergente ledger=${ledger.confirm_project_ref} config=${ref}`);
}

const porArquivo = new Map();
for (const linha of ledger.migrations ?? []) {
  if (porArquivo.has(linha.arquivo)) reprovar(`migration_duplicada ${linha.arquivo}`);
  porArquivo.set(linha.arquivo, linha);
}
for (const arquivo of arquivos) {
  if (!porArquivo.has(arquivo)) reprovar(`migration_fora_do_ledger ${arquivo}`);
  else {
    const linha = porArquivo.get(arquivo);
    const caminho = path.join(dirMigrations, arquivo);
    if (fs.existsSync(caminho)) {
      const sha = crypto.createHash('sha256').update(fs.readFileSync(caminho)).digest('hex');
      if (!linha.aplicada_em) continue; // ainda nao aplicada: o sha entra com a aplicacao
      if (!linha.sha256) reprovar(`aplicada_sem_sha ${arquivo}`);
      else if (linha.sha256 !== sha) reprovar(`sha_divergente ${arquivo} esperado=${linha.sha256} obtido=${sha}`);
    }
  }
}
for (const arquivo of porArquivo.keys()) {
  if (!arquivos.includes(arquivo)) reprovar(`ledger_sem_arquivo ${arquivo}`);
}

const baselinePath = path.resolve(raiz, BASELINE_PADRAO);
if (fs.existsSync(baselinePath)) {
  const baseline = lerJson(BASELINE_PADRAO);
  const noBanco = new Set((baseline.versoes ?? []).map((v) => String(v.version)));
  const noRepo = new Set(arquivos.map((f) => f.split('_')[0]));
  for (const arquivo of arquivos) {
    const linha = porArquivo.get(arquivo);
    if (linha?.aplicada_em && !noBanco.has(arquivo.split('_')[0]))
      reprovar(`baseline_falta_no_banco ${arquivo}`);
  }
  for (const versao of noBanco) if (!noRepo.has(versao)) reprovar(`baseline_so_no_banco ${versao}`);
}

if (saida.length) {
  for (const linha of saida) console.error(`ledger-migrations: ${linha}`);
  console.error(`ledger-migrations: ${saida.length} problema(s) em ${arquivos.length} migration(s)`);
  process.exit(1);
}
console.log(`ledger-migrations: OK — ${arquivos.length} migration(s) registrada(s), projeto ${ledger.confirm_project_ref}`);
