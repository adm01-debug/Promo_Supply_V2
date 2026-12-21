#!/usr/bin/env node
/**
 * ledger-drift — confere `supabase/migrations/` contra o `ledger.json` (lista fechada) e,
 * com `--remoto`, contra `supabase_migrations.schema_migrations` de producao.
 *
 * Por que existe: `supabase db push` e o `aplicar-migration-prod.yml` rodam fora deste
 * repositorio, entao uma migration podia ficar na main sem nunca ter sido aplicada, ou ser
 * reescrita depois de aplicada, sem ninguem ver. O ledger grava o sha256 de cada arquivo no
 * momento em que ele nasce; qualquer byte alterado depois reprova. O `--remoto` le o banco
 * pela Management API (somente leitura) e acusa:
 *
 *   - `ERRO fora_do_ledger <arquivo>`        `.sql` novo sem linha no ledger (lista fechada)
 *   - `ERRO ledger_sem_arquivo <arquivo>`    linha do ledger sem arquivo no repositorio
 *   - `ERRO migration_imutavel <arquivo>`    sha256 do arquivo difere do gravado no ledger
 *   - `ERRO data_invalida <arquivo>`         nome fora de `<14 digitos>_<nome>.sql`
 *   - `ERRO migration_vazia <arquivo>`       corpo sem SQL util (so comentario ou `select 1`)
 *   - `ERRO project_ref_divergente ...`      ledger, config.toml e projeto remoto diferentes
 *   - `ERRO faltando_em_producao <versao>`   arquivo do repo que o banco ainda nao tem
 *   - `ERRO aplicada_sem_arquivo <versao>`   versao aplicada no banco sem arquivo no repo
 *
 * Uso:
 *   node scripts/ci/ledger-drift.mjs --offline                      # so ledger x arquivos (PR)
 *   node scripts/ci/ledger-drift.mjs --remoto --json relatorios/ledger-drift.json
 *   node scripts/ci/ledger-drift.mjs --registrar                    # grava sha256 de arquivo novo
 *   node scripts/ci/ledger-drift.mjs --ledger <caminho>             # outro ledger (teste)
 *
 * `--remoto` exige `SUPABASE_ACCESS_TOKEN` no ambiente (secret do repositorio). Sem token,
 * ou com a API fora do ar, o script sai 2: nunca sai verde sem ter lido o banco.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const NOME_MIGRATION = /^(\d{14})_[A-Za-z0-9._-]+\.sql$/;
const LEDGER_PADRAO = 'supabase/migrations/ledger.json';
const REF_PROJETO = /^project_id\s*=\s*"([a-z0-9]{20})"/m;
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

export function corpoUtil(texto) {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((l) => l.replace(/--.*$/, '').trim())
    .filter(Boolean)
    .join('\n');
}

export function versaoDoArquivo(arquivo) {
  return arquivo.slice(0, 14);
}

/** Valida o ledger fechado contra os arquivos. Devolve o relatorio sem tocar na rede. */
export function validarLedger({ raiz = RAIZ, ledgerPath = LEDGER_PADRAO } = {}) {
  const erros = [];
  const foraDoLedger = [];
  const ledgerSemArquivo = [];
  const shaDivergente = [];
  const relatorio = {
    ok: false,
    fonte: 'offline',
    projeto: null,
    gerado_em: new Date().toISOString(),
    total_repo: 0,
    total_producao: null,
    faltando_em_producao: [],
    aplicada_sem_arquivo: [],
    fora_do_ledger: foraDoLedger,
    ledger_sem_arquivo: ledgerSemArquivo,
    sha_divergente: shaDivergente,
    erros,
  };

  const caminhoLedger = path.resolve(raiz, ledgerPath);
  let ledger;
  try {
    ledger = JSON.parse(fs.readFileSync(caminhoLedger, 'utf8'));
  } catch (e) {
    erros.push(`ERRO ledger_invalido nao-foi-possivel-ler-${ledgerPath} (${e.code ?? e.name})`);
    return relatorio;
  }
  if (!ledger || !Array.isArray(ledger.migrations)) {
    erros.push('ERRO ledger_invalido migrations-ausente');
    return relatorio;
  }
  relatorio.projeto = ledger.confirm_project_ref ?? null;

  const dirNome = ledger.migrations_dir ?? '.';
  const dirMigrations = path.resolve(path.dirname(caminhoLedger), dirNome);
  const configToml = path.resolve(
    path.dirname(caminhoLedger),
    ledger.config_toml ?? '../config.toml',
  );
  const textoConfig = fs.existsSync(configToml) ? fs.readFileSync(configToml, 'utf8') : '';
  const refConfig = REF_PROJETO.exec(textoConfig)?.[1];
  if (!refConfig) erros.push('ERRO project_ref_divergente config.toml-sem-project_id');
  else if (refConfig !== ledger.confirm_project_ref)
    erros.push(
      `ERRO project_ref_divergente ledger=${ledger.confirm_project_ref} config=${refConfig}`,
    );

  const arquivos = fs.existsSync(dirMigrations)
    ? fs
        .readdirSync(dirMigrations)
        .filter((f) => f.endsWith('.sql'))
        .sort()
    : [];
  relatorio.total_repo = arquivos.length;

  const porArquivo = new Map();
  for (const linha of ledger.migrations) {
    if (!linha || typeof linha.arquivo !== 'string') {
      erros.push('ERRO ledger_invalido linha-sem-arquivo');
      continue;
    }
    if (porArquivo.has(linha.arquivo)) erros.push(`ERRO ledger_duplicado ${linha.arquivo}`);
    porArquivo.set(linha.arquivo, linha);
  }

  for (const arquivo of arquivos) {
    if (!NOME_MIGRATION.test(arquivo)) {
      erros.push(`ERRO data_invalida ${arquivo} nome-fora-do-padrao`);
    } else {
      const util = corpoUtil(fs.readFileSync(path.join(dirMigrations, arquivo), 'utf8'));
      if (!util || /^select\s+1\s*;?$/i.test(util)) erros.push(`ERRO migration_vazia ${arquivo}`);
    }
    const linha = porArquivo.get(arquivo);
    if (!linha) {
      foraDoLedger.push(arquivo);
      erros.push(`ERRO fora_do_ledger ${arquivo}`);
      continue;
    }
    const obtido = sha256(fs.readFileSync(path.join(dirMigrations, arquivo)));
    if (!linha.sha256) {
      shaDivergente.push(arquivo);
      erros.push(`ERRO migration_imutavel ${arquivo} sha esperado=<ausente> obtido=${obtido}`);
    } else if (linha.sha256 !== obtido) {
      shaDivergente.push(arquivo);
      erros.push(`ERRO migration_imutavel ${arquivo} sha esperado=${linha.sha256} obtido=${obtido}`);
    }
  }
  for (const arquivo of porArquivo.keys()) {
    if (!arquivos.includes(arquivo)) {
      ledgerSemArquivo.push(arquivo);
      erros.push(`ERRO ledger_sem_arquivo ${arquivo}`);
    }
  }

  relatorio.ok = erros.length === 0;
  return relatorio;
}

/** Cruza o resultado local com as linhas de `schema_migrations` (producao). */
export function compararProducao(relatorio, linhasProducao, { projetoRemoto } = {}) {
  const erros = relatorio.erros;
  if (projetoRemoto && relatorio.projeto && projetoRemoto !== relatorio.projeto) {
    erros.push(`ERRO project_ref_divergente remoto=${projetoRemoto} ledger=${relatorio.projeto}`);
  }
  const banco = new Map((linhasProducao ?? []).map((l) => [String(l.version), l]));
  relatorio.total_producao = banco.size;

  // O repo e a verdade do que esta versionado. `faltando_em_producao` lista as versoes que o
  // repositorio declara e o banco nao tem (migration mesclada e nao aplicada).
  const noRepo = new Set();
  const caminhoLedger = path.resolve(relatorio._raiz, relatorio._ledgerPath);
  let ledger = { migrations_dir: '.' };
  try {
    ledger = JSON.parse(fs.readFileSync(caminhoLedger, 'utf8'));
  } catch {
    /* validarLedger ja registrou o erro */
  }
  const dirMigrations = path.resolve(path.dirname(caminhoLedger), ledger.migrations_dir ?? '.');
  const arquivos = fs.existsSync(dirMigrations)
    ? fs.readdirSync(dirMigrations).filter((f) => f.endsWith('.sql')).sort()
    : [];
  for (const arquivo of arquivos) {
    const versao = versaoDoArquivo(arquivo);
    if (!NOME_MIGRATION.test(arquivo)) continue;
    noRepo.add(versao);
    if (!banco.has(versao)) relatorio.faltando_em_producao.push(versao);
  }
  for (const versao of banco.keys()) {
    if (!noRepo.has(versao)) relatorio.aplicada_sem_arquivo.push(versao);
  }
  for (const versao of relatorio.faltando_em_producao)
    erros.push(`ERRO faltando_em_producao ${versao}`);
  for (const versao of relatorio.aplicada_sem_arquivo)
    erros.push(`ERRO aplicada_sem_arquivo ${versao}`);
  relatorio.ok = erros.length === 0;
  return relatorio;
}

/** Acrescenta ao ledger os arquivos que nasceram neste PR. Nunca altera sha de linha existente. */
export function registrarNovas({ raiz = RAIZ, ledgerPath = LEDGER_PADRAO } = {}) {
  const caminho = path.resolve(raiz, ledgerPath);
  const ledger = JSON.parse(fs.readFileSync(caminho, 'utf8'));
  const dirMigrations = path.resolve(path.dirname(caminho), ledger.migrations_dir ?? '.');
  const existentes = new Set((ledger.migrations ?? []).map((l) => l.arquivo));
  const arquivos = fs
    .readdirSync(dirMigrations)
    .filter((f) => NOME_MIGRATION.test(f))
    .sort();
  const novas = [];
  for (const arquivo of arquivos) {
    if (existentes.has(arquivo)) continue;
    ledger.migrations.push({
      arquivo,
      sha256: sha256(fs.readFileSync(path.join(dirMigrations, arquivo))),
    });
    novas.push(arquivo);
  }
  ledger.migrations.sort((a, b) => a.arquivo.localeCompare(b.arquivo));
  fs.writeFileSync(caminho, `${JSON.stringify(ledger, null, 2)}\n`);
  return novas;
}

async function lerProducao(token, ref, fetchImpl = fetch) {
  const resposta = await fetchImpl(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'select version, name from supabase_migrations.schema_migrations order by version',
    }),
  });
  if (!resposta.ok) {
    const erro = new Error(`Management API respondeu HTTP ${resposta.status}`);
    erro.status = resposta.status;
    throw erro;
  }
  const linhas = await resposta.json();
  if (!Array.isArray(linhas)) throw new Error('Management API nao devolveu lista');
  return linhas;
}

export async function executar(argv = process.argv.slice(2), { raiz = RAIZ, fetchImpl = fetch } = {}) {
  const arg = (nome, padrao) => {
    const i = argv.indexOf(nome);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : padrao;
  };
  const ledgerPath = arg('--ledger', LEDGER_PADRAO);
  const jsonOut = arg('--json', null);
  const offline = argv.includes('--offline');
  const remoto = argv.includes('--remoto');

  if (argv.includes('--registrar')) {
    const novas = registrarNovas({ raiz, ledgerPath });
    console.log(
      novas.length
        ? `ledger-drift: ${novas.length} migration(oes) registrada(s): ${novas.join(', ')}`
        : 'ledger-drift: nenhuma migration nova para registrar',
    );
  }

  if (offline && remoto) {
    console.error('ERRO uso --offline e --remoto sao exclusivos');
    return 2;
  }

  let relatorio = validarLedger({ raiz, ledgerPath });
  relatorio._raiz = raiz;
  relatorio._ledgerPath = ledgerPath;

  if (remoto) {
    const token = process.env.SUPABASE_ACCESS_TOKEN;
    if (!token) {
      console.error(
        'ERRO verificacao_indisponivel SUPABASE_ACCESS_TOKEN ausente — sem ler o banco nao da para afirmar que o ledger bate',
      );
      return 2;
    }
    const ref = relatorio.projeto ?? REF_PROJETO.exec(
      fs.readFileSync(path.resolve(raiz, caminhoConfig), 'utf8'),
    )?.[1];
    if (!ref) {
      console.error('ERRO project_ref_divergente sem-project-ref');
      return 2;
    }
    let linhas;
    try {
      linhas = await lerProducao(token, ref, fetchImpl);
    } catch (e) {
      const categoria = e?.status ?? e?.name ?? 'Error';
      console.error(`ERRO verificacao_indisponivel ${categoria}`);
      return 2;
    }
    relatorio.fonte = 'banco';
    relatorio = compararProducao(relatorio, linhas, { projetoRemoto: ref });
  }

  delete relatorio._raiz;
  delete relatorio._ledgerPath;
  const erros = relatorio.erros;
  for (const linha of erros) console.error(linha);
  if (jsonOut) {
    const destino = path.resolve(raiz, jsonOut);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, `${JSON.stringify(relatorio, null, 2)}\n`);
    console.log(`ledger-drift: relatorio escrito em ${jsonOut}`);
  }
  if (erros.length) {
    console.error(
      `ledger-drift: ${erros.length} problema(s) — repo=${relatorio.total_repo}` +
        (relatorio.total_producao === null ? '' : ` producao=${relatorio.total_producao}`) +
        ` faltando_em_producao=${relatorio.faltando_em_producao.length}` +
        ` aplicada_sem_arquivo=${relatorio.aplicada_sem_arquivo.length}`,
    );
    return 1;
  }
  console.log(
    `ledger-drift: OK — ${relatorio.total_repo} migration(oes) no repo` +
      (relatorio.total_producao === null ? ' (offline)' : `, ${relatorio.total_producao} em producao`) +
      `, projeto ${relatorio.projeto}`,
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await executar();
}