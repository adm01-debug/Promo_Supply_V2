#!/usr/bin/env node
// Link relativo quebrado em .md do repositorio.
//
// Os .md daqui sao a fonte que todo agente le antes de agir (AGENTS.md, docs/agentes/,
// docs/pendencias/). Arquivo renomeado ou movido deixava o link apontando para o vazio e
// nada no CI reclamava: o agente seguinte abria um caminho inexistente e tratava o tema como
// inexistente. Este guard fecha esse buraco.
//
// Escopo deliberado: SO alvo relativo de arquivo. URL externa (http/https/mailto), ancora
// pura (`#secao`), caminho com placeholder (`<nome>`, `${...}`, `{{...}}`) e link de
// referencia para fora do repo nao sao verificados — resolver isso exigiria rede ou
// adivinhacao, e os dois dariam falso vermelho.
//
// Uso: node scripts/ci/links-markdown.mjs [--raiz <dir>]

import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolverExecutavel } from '../lib/seguranca-processo.mjs';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const PASTAS_IGNORADAS = new Set(['.git', 'node_modules', 'dist', 'coverage', 'playwright-report']);

/**
 * Link quebrado que e' o PROPRIO achado documentado: `arquivo` -> alvos citados de proposito.
 * Nao e' atalho — e' a decisao registrada. Consertar o caminho falsificaria o relatorio.
 */
export const ALVOS_CITADOS = new Map([
  // Linha da tabela de auditoria que registra, como achado, o unico link de arquivo quebrado
  // do README.md ("DOCS/ADR/ contém só 0001-*.md e 0002-*.md"). O alvo tem de continuar
  // apontando para o lugar errado: e' isso que o achado diz.
  ['DOCS/ESTADO/L11_CI_TESTES_E_DOCS.md', new Set(['./DOCS/ADR/README.md'])],
]);

/** `[texto](alvo)` e `[texto](alvo "titulo")`; alvo entre `<>` tambem. */
const LINK_INLINE = /\[(?:[^\]]*)\]\(\s*(<[^>]*>|[^()\s]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
/** Definicao de referencia: `[id]: alvo "titulo"` no inicio da linha. */
const LINK_REFERENCIA = /^[ \t]{0,3}\[[^\]]+\]:[ \t]+(<[^>]*>|\S+)/gm;

/** Esquema de URL, ancora, caminho absoluto do servidor e placeholder: fora do escopo. */
function alvoExterno(alvo) {
  return (
    alvo === '' ||
    alvo.startsWith('#') ||
    alvo.startsWith('/') ||
    alvo.startsWith('//') ||
    /^[a-z][a-z0-9+.-]*:/i.test(alvo) ||
    alvo.includes('${') ||
    alvo.includes('{{') ||
    alvo.includes('<') ||
    // Regex e glob citados em linha de comando dentro de .md casam a forma `[...](...)`
    // sem serem link (medido: `grep -rhoE '["\'`]([a-zA-Z0-9_]+)'` em docs/qa/01-INVENTARIO.md).
    // Nenhum caminho de arquivo deste repo usa estes caracteres.
    /[[\]|\\*]/.test(alvo)
  );
}

/** Alvos relativos de arquivo citados no markdown, ja sem ancora e sem query. */
export function alvosRelativos(markdown) {
  const texto = semBlocosDeCodigo(String(markdown ?? ''));
  const alvos = [];
  for (const regex of [LINK_INLINE, LINK_REFERENCIA]) {
    regex.lastIndex = 0;
    for (const casamento of texto.matchAll(regex)) {
      const bruto = casamento[1].replace(/^<|>$/g, '').trim();
      const semAncora = bruto.split('#')[0].split('?')[0];
      if (alvoExterno(semAncora)) continue;
      alvos.push({ bruto, caminho: decodificar(semAncora) });
    }
  }
  return alvos;
}

/** `%20` e companhia aparecem em link de arquivo com espaco; no disco o nome vem decodificado. */
function decodificar(alvo) {
  try {
    return decodeURIComponent(alvo);
  } catch {
    return alvo;
  }
}

/**
 * Bloco de codigo nao e link: ``` cercado e recuo de 4 espacos viram linhas vazias.
 * Sem isto, exemplo de comando dentro de ``` (`[x](y)` em amostra de saida) virava
 * link quebrado e o guard reprovava documentacao correta.
 */
export function semBlocosDeCodigo(markdown) {
  const linhas = String(markdown ?? '').split(/\r?\n/);
  const saida = [];
  let cerca = null;
  for (const linha of linhas) {
    const abertura = /^[ \t]{0,3}(`{3,}|~{3,})/.exec(linha);
    if (cerca) {
      saida.push('');
      if (abertura && abertura[1][0] === cerca[0] && abertura[1].length >= cerca.length) cerca = null;
      continue;
    }
    if (abertura) {
      cerca = abertura[1];
      saida.push('');
      continue;
    }
    saida.push(linha.replace(/`[^`\n]*`/g, ''));
  }
  return saida.join('\n');
}

/** .md versionados (git) ou, sem git, os do disco. */
export function arquivosMarkdown(raiz = RAIZ) {
  const doGit = spawnSync(resolverExecutavel('git'), ['ls-files', '*.md'], { cwd: raiz, encoding: 'utf8' });
  if (doGit.status === 0 && typeof doGit.stdout === 'string' && doGit.stdout.trim() !== '') {
    return doGit.stdout.split('\n').filter(Boolean).sort();
  }
  const encontrados = [];
  (function visitar(rel) {
    const abs = rel ? path.join(raiz, rel) : raiz;
    for (const nome of readdirSync(abs).sort()) {
      if (PASTAS_IGNORADAS.has(nome)) continue;
      const filhoRel = rel ? `${rel}/${nome}` : nome;
      const st = statSync(path.join(abs, nome), { throwIfNoEntry: false });
      if (!st) continue;
      if (st.isDirectory()) visitar(filhoRel);
      else if (st.isFile() && nome.endsWith('.md')) encontrados.push(filhoRel);
    }
  })('');
  return encontrados.sort();
}

/** Links relativos de `arquivo` cujo alvo nao existe no disco. */
export function linksQuebradosDoArquivo(
  arquivoRel,
  raiz = RAIZ,
  ler = (p) => readFileSync(p, 'utf8'),
  citados = ALVOS_CITADOS,
) {
  const conteudo = ler(path.join(raiz, arquivoRel));
  const ignorados = citados.get(arquivoRel);
  const quebrados = [];
  for (const { bruto, caminho } of alvosRelativos(conteudo)) {
    if (ignorados?.has(bruto)) continue;
    const destino = path.resolve(raiz, path.dirname(arquivoRel), caminho);
    if (!existsSync(destino)) quebrados.push({ arquivo: arquivoRel, alvo: bruto });
  }
  return quebrados;
}

export function linksQuebrados(raiz = RAIZ) {
  return arquivosMarkdown(raiz).flatMap((arquivo) => linksQuebradosDoArquivo(arquivo, raiz));
}

export function principal(raiz = RAIZ) {
  const quebrados = linksQuebrados(raiz);
  if (quebrados.length === 0) {
    console.log(`links-markdown: OK — ${arquivosMarkdown(raiz).length} arquivo(s) .md sem link relativo quebrado`);
    return 0;
  }
  console.error('links-markdown: FALHOU — link relativo apontando para arquivo inexistente:');
  for (const { arquivo, alvo } of quebrados) console.error(`  ${arquivo} -> ${alvo}`);
  console.error(`\nTotal: ${quebrados.length} link(s) quebrado(s).`);
  return 1;
}

function chamadoDireto() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (chamadoDireto()) {
  const i = process.argv.indexOf('--raiz');
  process.exit(principal(i === -1 ? RAIZ : path.resolve(process.argv[i + 1])));
}
