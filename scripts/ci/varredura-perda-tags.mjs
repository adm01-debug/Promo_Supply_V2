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
// `**` e obrigatorio: `*` so casa um nivel e as tags usam `arquivo/2026-12-03/nome`,
// `arquivo/20261223/...` e `arquivo/nome` — com `*` a varredura veria 13 de 441.
function listarRefs() {
  const saida = git([
    'for-each-ref',
    '--format=%(objectname) %(refname:short)',
    'refs/tags/arquivo/**',
    'refs/tags/arquivo-local/**',
    'refs/heads/arquivo/**',
    'refs/remotes/origin/arquivo/**',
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

// Arquivos que a ref introduz em relacao a main — so o que ela ACRESCENTA ou
// MODIFICA, nao o que ja existia. Comparar com `main...ref` foi o erro da
// primeira versao: o diff de tres pontos lista tudo que mudou desde o ancestral
// comum, entao uma ref de novembro devolve o repositorio inteiro e toda renomeacao
// (DOCS/ -> docs/) vira "ausente" sem estar perdida. Dois pontos (`main..ref`)
// devolve so o que a ref tem a mais que a main.
function arquivosDaRef(sha) {
  const saida = git(['diff', '--name-status', MAIN, sha], { permitirFalha: true });
  if (saida === null) return [];
  return saida
    .split('\n')
    .filter(Boolean)
    .map((l) => l.split('\t'))
    // A = adicionado, M = modificado, D = removido na ref (nao interessa:
    // remover e o oposto de carregar trabalho novo), R/C = rename/copy.
    .filter(([st]) => st === 'A' || st === 'M' || st.startsWith('R') || st.startsWith('C'))
    .map((partes) => partes[partes.length - 1])
    .filter(Boolean);
}

// A main tem `DOCS/` E `docs/` como pastas distintas no git (case-sensitive no
// indice), mas o Windows/WSL as trata como a mesma. Um arquivo que a ref guarda
// em `DOCS/x.md` e que hoje vive em `docs/x.md` NAO esta perdido — so mudou de
// caixa. Sem isso, 38 arquivos de documentacao apareciam como ausentes.
function existeNaMain(caminho) {
  if (git(['cat-file', '-e', `${MAIN}:${caminho}`], { permitirFalha: true }) !== null) return true;
  // Um replace so: encadear os dois desfaz o primeiro (docs/ volta a DOCS/).
  const alternado = caminho.startsWith('DOCS/')
    ? `docs/${caminho.slice(5)}`
    : caminho.startsWith('docs/')
      ? `DOCS/${caminho.slice(5)}`
      : null;
  return (
    alternado !== null &&
    git(['cat-file', '-e', `${MAIN}:${alternado}`], { permitirFalha: true }) !== null
  );
}

// Um arquivo citado por uma ref pode estar ausente da main por tres razoes muito
// diferentes, e confundi-las gera alarme falso em massa:
//   a) NUNCA esteve na main         -> trabalho a resgatar (o que importa);
//   b) esteve e foi REMOVIDO com PR -> codigo orfao retirado de proposito;
//   c) mudou so a caixa DOCS/docs   -> tratado em existeNaMain.
// Sem separar (b), 408 refs citando `Atom.tsx` pareciam perda, quando a main o
// apagou na #1256 por ser orfao que nenhuma linha alcancava.
function situacaoNaMain(caminho) {
  if (existeNaMain(caminho)) return 'presente';
  const removido = git(
    ['log', '--format=%h %s', '--diff-filter=D', '-1', MAIN, '--', caminho],
    { permitirFalha: true },
  );
  return removido && removido.trim() ? { removido: removido.trim() } : 'nunca';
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
// Arquivo ignorado pelo repositorio nao e trabalho: e artefato de build. O
// `.gitignore:33` ignora `docs/contexto/*` (gerado na branch `contexto` pelo
// contexto.yml, nunca em main), e 1157 dos 1172 "ausentes" vinham so de la.
function ehIgnorado(caminho) {
  // `_arquivo-agentes/<data>/<nome>/untracked/<caminho real>` e pasta de backup:
  // o script guardou ali a foto do trabalho nao commitado. O arquivo de verdade
  // vive no caminho apos `untracked/`, entao e ELE que precisa ser procurado na
  // main. Se ja esta la, o backup cumpriu o papel e nao ha o que resgatar.
  // Sem isso, `zappMensagens.ts` (presente e em uso na main) aparecia como
  // ausente porque o backup esta num diretorio que a main nunca tera.
  const m = caminho.match(/^_arquivo-agentes\/[^/]+\/[^/]+\/untracked\/(.+)$/);
  if (m) return existeNaMain(m[1]);
  // Os manifestos e diffs do mesmo diretorio sao a propria foto — nada a resgatar.
  if (caminho.startsWith('_arquivo-agentes/')) return true;
  return git(['check-ignore', '-q', '--no-index', caminho], { permitirFalha: true }) !== null;
}

const classificados = new Map();
for (const caminho of todosArquivos) {
  if (ehIgnorado(caminho)) continue;
  const situacao = situacaoNaMain(caminho);
  if (situacao !== 'presente') {
    classificados.set(caminho, {
      situacao,
      refs: porRef.filter((r) => r.arquivos.includes(caminho)).map((r) => r.nome),
    });
  }
}

const nuncaIncorporados = [...classificados.entries()].filter(([, v]) => v.situacao === 'nunca');
const removidosDeProposito = [...classificados.entries()].filter(
  ([, v]) => v.situacao !== 'nunca',
);

const resumo = {
  refs: refs.length,
  arquivosDistintos: todosArquivos.size,
  existemNaMain: todosArquivos.size - classificados.size,
  removidosDeProposito: removidosDeProposito.map(([caminho, v]) => ({
    caminho,
    removidoEm: v.situacao.removido,
    refs: v.refs,
  })),
  aResgatar: nuncaIncorporados.map(([caminho, v]) => ({ caminho, refs: v.refs })),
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
  linhas.push(`| Removidos de proposito por PR | ${resumo.removidosDeProposito.length} |`);
  linhas.push(`| **A resgatar (nunca na main)** | **${resumo.aResgatar.length}** |`);
  linhas.push('');

  if (resumo.aResgatar.length === 0) {
    linhas.push('Nenhum trabalho perdido: todo arquivo citado por essas refs existe na main');
    linhas.push('ou foi removido de la por uma PR explicita.');
  } else {
    linhas.push('## A resgatar — nunca estiveram na main');
    linhas.push('');
    linhas.push('Estes precisam de veredito: implementar, superar ou descartar com prova.');
    linhas.push('');
    linhas.push('| Arquivo | Refs |');
    linhas.push('| --- | --- |');
    for (const { caminho, refs: de } of resumo.aResgatar) {
      linhas.push(`| \`${caminho}\` | ${de.length} |`);
    }
  }

  if (resumo.removidosDeProposito.length > 0) {
    linhas.push('');
    linhas.push('## Removidos de proposito (nao sao perda)');
    linhas.push('');
    linhas.push('| Arquivo | Removido em | Refs |');
    linhas.push('| --- | --- | --- |');
    for (const { caminho, removidoEm, refs: de } of resumo.removidosDeProposito) {
      linhas.push(`| \`${caminho}\` | ${removidoEm} | ${de.length} |`);
    }
  }
  process.stdout.write(`${linhas.join('\n')}\n`);
}
process.exit(0);
