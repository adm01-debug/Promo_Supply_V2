/**
 * Guard: `package.json`, `package-lock.json` e `bun.lock` em sincronia.
 *
 * Por que existe: a Vercel instala com `npm ci`, que FALHA FECHADO quando o
 * `package-lock.json` resolve uma versao que o `package.json` nao aceita. O CI
 * instala com `bun install`, que le o `bun.lock` e nao olha o lock do npm --
 * entao uma PR de bump do dependabot (configurado para bun) passa verde no CI e
 * quebra o deploy de producao no proximo build. Aconteceu de verdade: as PRs
 * #479 (react-day-picker 8.10.2 -> 10.0.2) e #481 (i18next 26.7.2 -> 27.2.4)
 * mergearam o `package.json` novo sem regenerar o lock do npm, e `npm ci`
 * passou a falhar com
 *   "lock file's i18next@26.7.2 does not satisfy i18next@27.2.10".
 * O `AGENTS.md` ja documentava o risco; nada o media.
 *
 * Mora em `*.unit.mjs` de proposito: o passo `node --test scripts/ci/*.unit.mjs`
 * do `guards.yml` ja varre essa pasta, entao o guard entra em CI sem precisar de
 * alteracao de workflow.
 *
 * O que ele NAO faz: resolver semver completo. O `package.json` deste repo usa
 * so `^`, `~` e versao exata (medido: 97 + 1 + 6 das 104 dependencias diretas).
 * Qualquer outra forma de range e' CONTADA e reportada como nao conferida, nunca
 * silenciada.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const RAIZ = join(fileURLToPath(import.meta.url), '../../..');

const ler = (rel) => JSON.parse(readFileSync(join(RAIZ, rel), 'utf8'));
const lerTexto = (rel) => readFileSync(join(RAIZ, rel), 'utf8');

/** `1.2.3` -> [1,2,3]; devolve null se nao for versao simples. */
export function partes(versao) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(versao ?? '');
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** compara duas versoes: -1, 0, 1. */
export function comparar(a, b) {
  const pa = partes(a);
  const pb = partes(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

/**
 * `versao` satisfaz `range`? Trata `^`, `~` e exato. Devolve `null` quando o
 * range nao e' de uma forma que este guard sabe conferir.
 */
export function satisfaz(versao, range) {
  if (typeof range !== 'string' || typeof versao !== 'string') return null;
  // Alias/arquivo/git/workspace: fora do escopo deste guard.
  if (/^(npm:|file:|link:|git|https?:|workspace:)/.test(range)) return null;

  const pv = partes(versao);
  if (!pv) return null;

  if (/^\d/.test(range)) {
    const pr = partes(range);
    if (!pr) return null;
    return comparar(versao, range) === 0;
  }

  const prefixo = range[0];
  const base = partes(range.slice(1));
  if (!base || !'^~'.includes(prefixo)) return null;
  if (comparar(versao, range.slice(1)) === -1) return false;

  if (prefixo === '^') {
    // ^1.2.3 -> >=1.2.3 <2.0.0 ; ^0.2.3 -> >=0.2.3 <0.3.0 ; ^0.0.3 -> =0.0.3
    if (base[0] > 0) return pv[0] === base[0];
    if (base[1] > 0) return pv[0] === 0 && pv[1] === base[1];
    return pv[0] === 0 && pv[1] === 0 && pv[2] === base[2];
  }
  // ~1.2.3 -> >=1.2.3 <1.3.0
  return pv[0] === base[0] && pv[1] === base[1];
}

function dependenciasDiretas(pkg) {
  return { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
}

/** versao resolvida no package-lock.json para uma dependencia de topo. */
function versaoNoLockNpm(lock, nome) {
  return lock.packages?.[`node_modules/${nome}`]?.version ?? null;
}

/** versoes que o bun.lock declara para um pacote (pode haver mais de uma). */
export function versoesNoBunLock(texto, nome) {
  const escapado = nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`"${escapado}@(\\d[^"]*)"`, 'g');
  return [...texto.matchAll(re)].map((m) => m[1]);
}

test('package-lock.json resolve uma versao que o package.json aceita', () => {
  const pkg = ler('package.json');
  const lock = ler('package-lock.json');
  const diretas = dependenciasDiretas(pkg);

  const divergentes = [];
  const ausentes = [];
  let naoConferidos = 0;

  for (const [nome, range] of Object.entries(diretas)) {
    const versao = versaoNoLockNpm(lock, nome);
    if (!versao) {
      ausentes.push(`${nome} (package.json pede ${range})`);
      continue;
    }
    const ok = satisfaz(versao, range);
    if (ok === null) {
      naoConferidos += 1;
      continue;
    }
    if (!ok) divergentes.push(`${nome}: lock=${versao} nao satisfaz ${range}`);
  }

  assert.deepEqual(
    ausentes,
    [],
    'dependencia direta sem entrada no package-lock.json — `npm ci` falha com "Missing: … from lock file". Rode `npm install --package-lock-only` e commite o lock.',
  );
  assert.deepEqual(
    divergentes,
    [],
    'package-lock.json fora de sincronia com package.json — `npm ci` falha e o deploy da Vercel quebra. Rode `npm install --package-lock-only` e commite o lock.',
  );
  // Uma forma de range nova nao pode passar batida sem ninguem notar.
  assert.ok(
    naoConferidos <= 2,
    `${naoConferidos} dependencia(s) com forma de range que este guard nao sabe conferir; estenda satisfaz() em scripts/ci/check-lockfiles-sync.unit.mjs`,
  );
});

test('overrides sao >= a dependencia direta de mesmo nome (senao npm sai EOVERRIDE)', () => {
  const pkg = ler('package.json');
  const diretas = dependenciasDiretas(pkg);
  const problemas = [];

  for (const [nome, valor] of Object.entries(pkg.overrides ?? {})) {
    const direta = diretas[nome];
    if (!direta || typeof valor !== 'string') continue;
    const vOverride = valor.replace(/^[\^~]/, '');
    const vDireta = direta.replace(/^[\^~]/, '');
    const cmp = comparar(vOverride, vDireta);
    if (cmp === null) continue;
    if (cmp < 0) {
      problemas.push(`overrides.${nome}=${valor} e menor que a dependencia direta ${direta}`);
    }
  }

  assert.deepEqual(
    problemas,
    [],
    'override menor que a dependencia direta de mesmo nome: `npm ci` sai EOVERRIDE e TODO commit seguinte falha o deploy (AGENTS.md, secao Stack).',
  );
});

test('bun.lock e package-lock.json nao divergem nas dependencias diretas', () => {
  const pkg = ler('package.json');
  const lock = ler('package-lock.json');
  const bun = lerTexto('bun.lock');
  const diretas = dependenciasDiretas(pkg);

  const divergentes = [];
  for (const [nome, range] of Object.entries(diretas)) {
    const noBun = versoesNoBunLock(bun, nome);
    if (noBun.length === 0) continue; // bun.lock pode omitir o que vem por outro caminho
    // Basta que ALGUMA versao declarada no bun.lock satisfaca o range: o mesmo
    // pacote pode aparecer mais de uma vez (dependencia transitiva de outra).
    const algumaSatisfaz = noBun.some((v) => satisfaz(v, range) === true);
    const todasDesconhecidas = noBun.every((v) => satisfaz(v, range) === null);
    if (!algumaSatisfaz && !todasDesconhecidas) {
      divergentes.push(`${nome}: bun.lock=${noBun.join('/')} nao satisfaz ${range} (npm lock=${versaoNoLockNpm(lock, nome)})`);
    }
  }

  assert.deepEqual(
    divergentes,
    [],
    'bun.lock fora de sincronia com package.json: o CI instala com bun e o deploy com npm — os dois lockfiles precisam andar juntos.',
  );
});

test('satisfaz() cobre as formas de range que o repo usa', () => {
  assert.equal(satisfaz('1.2.3', '1.2.3'), true);
  assert.equal(satisfaz('1.2.4', '1.2.3'), false);
  assert.equal(satisfaz('1.9.0', '^1.2.3'), true);
  assert.equal(satisfaz('2.0.0', '^1.2.3'), false);
  assert.equal(satisfaz('1.2.2', '^1.2.3'), false);
  assert.equal(satisfaz('0.2.9', '^0.2.3'), true);
  assert.equal(satisfaz('0.3.0', '^0.2.3'), false);
  assert.equal(satisfaz('0.0.3', '^0.0.3'), true);
  assert.equal(satisfaz('0.0.4', '^0.0.3'), false);
  assert.equal(satisfaz('1.2.9', '~1.2.3'), true);
  assert.equal(satisfaz('1.3.0', '~1.2.3'), false);
  // O caso real que quebrou o deploy.
  assert.equal(satisfaz('26.7.2', '^27.2.4'), false);
  assert.equal(satisfaz('27.2.10', '^27.2.4'), true);
  assert.equal(satisfaz('8.10.2', '^10.0.2'), false);
  // Formas fora do escopo viram null, nunca false silencioso.
  assert.equal(satisfaz('1.0.0', 'npm:outro@1.0.0'), null);
  assert.equal(satisfaz('1.0.0', '>=1.0.0'), null);
  assert.equal(satisfaz('latest', '^1.0.0'), null);
});

/**
 * O teste acima aceita QUALQUER versao do `bun.lock` que caiba no range do
 * `package.json` -- e e por isso que ele passava verde com os dois lockfiles
 * resolvendo versoes diferentes. Medido na `main` de 09/12/2026: `package.json`
 * pedia `lucide-react: ^1.83.0`, o `bun.lock` fixava 1.83.0 e o
 * `package-lock.json` fixava 1.85.0 -- as duas satisfazem o range, entao nenhum
 * guard reclamava, mas o CI (bun) testava 1.83.0 enquanto a Vercel (`npm ci`)
 * publicava 1.85.0. Arvore de dependencia diferente entre o que se testa e o que
 * se publica e exatamente o que esta suite existe para impedir.
 *
 * Aqui a assercao e de IGUALDADE, nao de compatibilidade: a versao que o
 * `package-lock.json` resolve para a dependencia direta tem de estar entre as que
 * o `bun.lock` declara para o mesmo pacote (ele pode declarar mais de uma quando
 * o pacote tambem entra por caminho transitivo).
 */
test('a versao resolvida e a MESMA nos dois lockfiles (nao so compativel)', () => {
  const pkg = ler('package.json');
  const lock = ler('package-lock.json');
  const bun = lerTexto('bun.lock');
  const diretas = dependenciasDiretas(pkg);

  const divergentes = [];
  let conferidos = 0;
  for (const nome of Object.keys(diretas)) {
    const noBun = versoesNoBunLock(bun, nome);
    const noNpm = versaoNoLockNpm(lock, nome);
    // Pacote que um dos dois lockfiles nao declara ja e cobrado pelos testes acima.
    if (noBun.length === 0 || !noNpm) continue;
    conferidos += 1;
    if (!noBun.includes(noNpm)) {
      divergentes.push(`${nome}: package-lock.json=${noNpm}, bun.lock=${noBun.join('/')}`);
    }
  }

  assert.deepEqual(
    divergentes,
    [],
    'os dois lockfiles resolvem versoes diferentes para a mesma dependencia direta: o CI instala com bun e a Vercel com `npm ci`, entao o que foi testado nao e o que vai para producao. Alinhe os dois (`bun add <pacote>@<versao-do-npm-lock>` + `npm install --package-lock-only`).',
  );
  // Fail-closed: se a leitura de um dos locks parar de casar nome de pacote, o
  // teste nao pode se declarar OK por ter conferido zero.
  assert.ok(conferidos >= 90, `so ${conferidos} dependencias diretas conferidas nos dois lockfiles; esperado >= 90`);
});
