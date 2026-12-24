#!/usr/bin/env node
// Varredura mecanica de perda de trabalho em refs de arquivo (tags/branches).
//
// Para cada ref `arquivo/*` ou `arquivo-local/*`, lista os arquivos que ela
// carrega, confronta um a um com `main` e reporta SO o que nao existe la.
// E o teste que derrubou a falsa impressao de que 339 tags guardavam trabalho
// perdido: dos 793 arquivos distintos, 772 estavam na main.
//
// Por que `git cat-file -e` e nao `git merge-base --is-ancestor`:
// squash-merge reescreve o commit, entao a ancestralidade mente — diz "nao
// contem" mesmo quando o conteudo identico ja esta na main. A unica prova
// valida e procurar o arquivo pelo caminho na main.
//
// Uso:
//   node scripts/ci/varredura-perda-tags.mjs [--main origin/main] [--json]
//
// NUNCA apaga nada. Exit 0 sempre (informativo). Exit 2 so se o git falhar.

import { execFileSync } from 'node:child_process';

const arg = (nome, padrao) => {
  const i = process.argv.indexOf(nome);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : padrao;
};
const MAIN = arg('--main', 'origin/main');
const JSON_OUT = process.argv.includes('--json');

function git(args, opcoes = {}) {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
      ...opcoes,
    });
  } catch (e) {
    if (opcoes.permitirFalha) return null;
    process.stderr.write(`git ${args.join(' ')} falhou: ${e.message}\n`);
    process.exit(2);
  }
}

// Refs de arquivo: tags `arquivo/*`, `arquivo-local/*` e branches homonimas.
function listarRefs() {
  const saida = git([
    'for-each-ref',
    '--format=%(objectname) %(refname:short)',
    'refs/tags/arquivo/*',
    'refs/tags/arquivo-local/*',
    'refs/heads/arquivo/*',
    'refs/remotes/origin/arquivo/*',
  ]);
  return saida
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [sha, nome] = l.split(' ');
      return { sha, nome };
    });
}

// Arquivos que a ref toca em relacao a main (so o nome, nao o conteudo).
function arquivosDaRef(sha) {
  const saida = git(['diff', '--name-only', `${MAIN}...${sha}`], { permitirFalha: true });
  if (saida === null) {
    // Commit sem ancestral comum com a main: comparar contra arvore vazia.
    const alt = git(['ls-tree', '-r', '--name-only', sha], { permitirFalha: true });
    return alt ? alt.split('\n').filter(Boolean) : [];
  }
  return saida.split('\n').filter(Boolean);
}

function existeNaMain(caminho) {
  return git(['cat-file', '-e', `${MAIN}:${caminho}`], { permitirFalha: true }) !== null;
}

const refs = listarRefs();
if (refs.length === 0) {
  process.stdout.write('Nenhuma ref arquivo/* encontrada. Nada a varrer.\n');
  process.exit(0);
}

const todosArquivos = new Set();
const porRef = [];
for (const ref of refs) {
  const arquivos = arquivosDaRef(ref.sha);
  for (const a of arquivos) todosArquivos.add(a);
  porRef.push({ ...ref, total: arquivos.length, arquivos });
}

// Um so teste por caminho distinto — 793 testes, nao um por ref.
const ausentes = new Map();
for (const caminho of todosArquivos) {
  if (!existeNaMain(caminho)) {
    ausentes.set(
      caminho,
      porRef.filter((r) => r.arquivos.includes(caminho)).map((r) => r.nome),
    );
  }
}

const resumo = {
  refs: refs.length,
  arquivosDistintos: todosArquivos.size,
  existemNaMain: todosArquivos.size - ausentes.size,
  ausentes: [...ausentes.entries()].map(([caminho, deRefs]) => ({ caminho, refs: deRefs })),
};

if (JSON_OUT) {
  process.stdout.write(`${JSON.stringify(resumo, null, 2)}\n`);
} else {
  const linhas = [];
  linhas.push('# Varredura de perda em refs `arquivo/*`');
  linhas.push('');
  linhas.push(`Base de comparacao: \`${MAIN}\``);
  linhas.push('');
  linhas.push('| Medida | Valor |');
  linhas.push('| --- | --- |');
  linhas.push(`| Refs varridas | ${resumo.refs} |`);
  linhas.push(`| Arquivos distintos | ${resumo.arquivosDistintos} |`);
  linhas.push(`| Existem na main | ${resumo.existemNaMain} |`);
  linhas.push(`| **Ausentes na main** | **${resumo.ausentes.length}** |`);
  linhas.push('');
  if (resumo.ausentes.length === 0) {
    linhas.push('Nenhum trabalho perdido: todo arquivo citado por essas refs existe na main.');
  } else {
    linhas.push('## Arquivos ausentes na main');
    linhas.push('');
    linhas.push('Cada um precisa de veredito manual: incorporado, superado ou trabalho a resgatar.');
    linhas.push('');
    linhas.push('| Arquivo | Vem de |');
    linhas.push('| --- | --- |');
    for (const { caminho, refs: de } of resumo.ausentes) {
      linhas.push(`| \`${caminho}\` | ${de.length} ref(s) |`);
    }
  }
  process.stdout.write(`${linhas.join('\n')}\n`);
}
process.exit(0);
