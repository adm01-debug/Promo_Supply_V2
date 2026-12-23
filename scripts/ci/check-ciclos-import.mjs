#!/usr/bin/env node
// Monta o grafo de imports estaticos de `src/` e reprova quando ha ciclo. Ciclo de import
// nao quebra o build do Vite, mas deixa o modulo meio-inicializado em runtime (constante
// `undefined` no primeiro acesso, dependendo de quem carrega primeiro) e e o tipo de bug
// que so aparece em producao, depois de um split de chunk mudar a ordem de carga.
//
// O que conta como aresta: `import ... from`, `export ... from` e `import type ... from`
// — inclusive o type-only, porque o objetivo aqui e manter a dependencia entre modulos
// acíclica, nao so a ordem de execucao. `import()` dinamico NAO conta: e justamente a
// fronteira preguicosa (React.lazy das rotas) que corta o ciclo em runtime.
// Modulo externo (sem `@/` nem `./`) e ignorado: o grafo e so de `src/`.
//
// `src/vendor/` fica de fora: e copia selada de outro repositorio (`.promo-tarefas.lock`
// guarda o hash de cada arquivo), entao um ciclo la se corrige no repositorio de origem,
// nao aqui — editar a copia quebraria o vendor-sync.

import { readdirSync, readFileSync, statSync } from 'fs';
import { join, dirname, resolve, sep } from 'path';
import { fileURLToPath } from 'url';

export const RAIZ = join(fileURLToPath(import.meta.url), '../../..');

const EXTENSOES = ['.ts', '.tsx', '.js', '.jsx'];
const IGNORAR_DIR = new Set(['node_modules', 'dist', 'build', 'coverage', '.git']);
export const VENDOR = 'src/vendor/';

const normalizar = (p) => p.split(sep).join('/');

export function varrerArquivos(raiz, sub = 'src', acc = []) {
  let entradas;
  try {
    entradas = readdirSync(join(raiz, sub), { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entradas.sort((a, b) => a.name.localeCompare(b.name))) {
    if (IGNORAR_DIR.has(e.name)) continue;
    const rel = `${sub}/${e.name}`;
    if (`${rel}/`.startsWith(VENDOR)) continue;
    if (e.isDirectory()) varrerArquivos(raiz, rel, acc);
    else if (e.isFile() && EXTENSOES.some((x) => rel.endsWith(x))) acc.push(rel);
  }
  return acc;
}

const RE_IMPORT = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]/g;
const RE_IMPORT_SIMPLES = /(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g;

export function extrairEspecificadores(codigo) {
  const sem = codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
  const out = [];
  for (const re of [RE_IMPORT, RE_IMPORT_SIMPLES]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(sem)) !== null) out.push(m[1]);
  }
  return out;
}

// Resolve o especificador para um caminho relativo a raiz do repo, ou null quando e modulo
// externo / arquivo que nao existe (asset, .css, pacote do node_modules).
export function resolverEspecificador(espec, arquivoAtual, existe) {
  let base;
  if (espec.startsWith('@/')) base = `src/${espec.slice(2)}`;
  else if (espec.startsWith('./') || espec.startsWith('../')) {
    base = normalizar(resolve('/' + dirname(arquivoAtual), espec)).replace(/^\//, '');
  } else return null;

  const candidatos = [base, ...EXTENSOES.map((x) => base + x), ...EXTENSOES.map((x) => `${base}/index${x}`)];
  for (const c of candidatos) {
    if (EXTENSOES.some((x) => c.endsWith(x)) && existe(c)) return c;
  }
  return null;
}

export function montarGrafo(raiz, arquivos) {
  const conjunto = new Set(arquivos);
  const existe = (rel) => conjunto.has(rel);
  const grafo = new Map();
  for (const arq of arquivos) {
    const codigo = readFileSync(join(raiz, arq), 'utf8');
    const destinos = new Set();
    for (const espec of extrairEspecificadores(codigo)) {
      const alvo = resolverEspecificador(espec, arq, existe);
      if (alvo && alvo !== arq) destinos.add(alvo);
    }
    grafo.set(arq, [...destinos].sort());
  }
  return grafo;
}

// Tarjan: componentes fortemente conexos. Componente com mais de um no (ou no com aresta
// para si mesmo, ja filtrada acima) e ciclo.
export function encontrarCiclos(grafo) {
  const indice = new Map();
  const low = new Map();
  const naPilha = new Set();
  const pilha = [];
  const ciclos = [];
  let contador = 0;

  const nos = [...grafo.keys()].sort();
  for (const raizNo of nos) {
    if (indice.has(raizNo)) continue;
    // Iterativo: a arvore de `src/` passa de 1.000 modulos e a versao recursiva estourava
    // a pilha do Node em cadeias longas de import.
    const trabalho = [[raizNo, 0]];
    indice.set(raizNo, contador);
    low.set(raizNo, contador);
    contador += 1;
    pilha.push(raizNo);
    naPilha.add(raizNo);
    while (trabalho.length > 0) {
      const topo = trabalho[trabalho.length - 1];
      const [no, i] = topo;
      const vizinhos = grafo.get(no) ?? [];
      if (i < vizinhos.length) {
        topo[1] += 1;
        const viz = vizinhos[i];
        if (!grafo.has(viz)) continue;
        if (!indice.has(viz)) {
          indice.set(viz, contador);
          low.set(viz, contador);
          contador += 1;
          pilha.push(viz);
          naPilha.add(viz);
          trabalho.push([viz, 0]);
        } else if (naPilha.has(viz)) {
          low.set(no, Math.min(low.get(no), indice.get(viz)));
        }
        continue;
      }
      trabalho.pop();
      if (trabalho.length > 0) {
        const pai = trabalho[trabalho.length - 1][0];
        low.set(pai, Math.min(low.get(pai), low.get(no)));
      }
      if (low.get(no) === indice.get(no)) {
        const componente = [];
        let atual;
        do {
          atual = pilha.pop();
          naPilha.delete(atual);
          componente.push(atual);
        } while (atual !== no);
        if (componente.length > 1) ciclos.push(componente.sort());
      }
    }
  }
  return ciclos.sort((a, b) => a[0].localeCompare(b[0]));
}

export function analisar(raiz = RAIZ) {
  const arquivos = varrerArquivos(raiz);
  const grafo = montarGrafo(raiz, arquivos);
  return { arquivos, grafo, ciclos: encontrarCiclos(grafo) };
}

if (process.argv[1] && normalizar(process.argv[1]).endsWith('scripts/ci/check-ciclos-import.mjs')) {
  const { arquivos, ciclos } = analisar();
  if (ciclos.length === 0) {
    console.log(`OK: ${arquivos.length} modulos de src/ varridos, nenhum ciclo de import.`);
    process.exit(0);
  }
  console.error(`FALHA: ${ciclos.length} ciclo(s) de import em src/:`);
  for (const c of ciclos) console.error(`  - ${c.join(' <-> ')}`);
  console.error('Quebre o ciclo movendo o tipo/constante compartilhado para um modulo fora dele.');
  process.exit(1);
}
