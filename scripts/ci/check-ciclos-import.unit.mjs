// Suite do guard de ciclos de import. Fixture em diretorio temporario para provar as
// decisoes que o grafo toma: `import type` CONTA como aresta (a dependencia entre modulos
// e o que se quer aciclico), `import()` dinamico NAO conta (e a fronteira preguicosa das
// rotas), `src/vendor/` fica fora (copia selada de outro repositorio) e o ciclo de tres
// modulos aparece uma vez so, nao tres.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { analisar, extrairEspecificadores } from './check-ciclos-import.mjs';

function fixture(arquivos) {
  const raiz = mkdtempSync(join(tmpdir(), 'ciclos-'));
  for (const [rel, corpo] of Object.entries(arquivos)) {
    const destino = join(raiz, rel);
    mkdirSync(join(destino, '..'), { recursive: true });
    writeFileSync(destino, corpo);
  }
  return raiz;
}

function comFixture(arquivos, fn) {
  const raiz = fixture(arquivos);
  try {
    return fn(analisar(raiz));
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}

test('grafo sem ciclo passa', () => {
  comFixture({
    'src/a.ts': "import { b } from './b';\nimport { c } from '@/c';\nexport const a = b + c;\n",
    'src/b.ts': "import { base } from '@/base';\nexport const b = base;\n",
    'src/c.ts': "import { base } from './base';\nexport const c = base;\n",
    'src/base.ts': 'export const base = 1;\n',
  }, ({ ciclos }) => assert.deepEqual(ciclos, []));
});

test('ciclo de dois modulos e reprovado', () => {
  comFixture({
    'src/a.ts': "import { b } from './b';\nexport const a = b;\n",
    'src/b.ts': "import { a } from './a';\nexport const b = a;\n",
  }, ({ ciclos }) => assert.deepEqual(ciclos, [['src/a.ts', 'src/b.ts']]));
});

test('ciclo de tres modulos sai uma vez, nao tres', () => {
  comFixture({
    'src/a.ts': "import { b } from './b';\nexport const a = b;\n",
    'src/b.ts': "import { c } from './c';\nexport const b = c;\n",
    'src/c.ts': "import { a } from '@/a';\nexport const c = a;\n",
  }, ({ ciclos }) => assert.deepEqual(ciclos, [['src/a.ts', 'src/b.ts', 'src/c.ts']]));
});

test('`import type` conta como aresta do ciclo', () => {
  comFixture({
    'src/a.ts': "import type { B } from './b';\nexport const a = (x: B) => x;\n",
    'src/b.ts': "import { a } from './a';\nexport type B = number;\nexport const usa = a;\n",
  }, ({ ciclos }) => assert.deepEqual(ciclos, [['src/a.ts', 'src/b.ts']]));
});

test('`export ... from` conta como aresta do ciclo', () => {
  comFixture({
    'src/a.ts': "export { b } from './b';\n",
    'src/b.ts': "import { a } from './a';\nexport const b = a;\n",
  }, ({ ciclos }) => assert.deepEqual(ciclos, [['src/a.ts', 'src/b.ts']]));
});

test('`import()` dinamico nao fecha ciclo', () => {
  comFixture({
    'src/a.ts': "export const carregar = () => import('./b');\nexport const a = 1;\n",
    'src/b.ts': "import { a } from './a';\nexport const b = a;\n",
  }, ({ ciclos }) => assert.deepEqual(ciclos, []));
});

test('ciclo dentro de src/vendor/ nao reprova (copia selada)', () => {
  comFixture({
    'src/app.ts': 'export const app = 1;\n',
    'src/vendor/promo-tarefas/x.ts': "import { y } from './y';\nexport const x = y;\n",
    'src/vendor/promo-tarefas/y.ts': "import { x } from './x';\nexport const y = x;\n",
  }, ({ ciclos, arquivos }) => {
    assert.deepEqual(ciclos, []);
    assert.deepEqual(arquivos, ['src/app.ts']);
  });
});

test('index.ts do diretorio resolve como alvo', () => {
  comFixture({
    'src/a.ts': "import { b } from './pasta';\nexport const a = b;\n",
    'src/pasta/index.ts': "import { a } from '../a';\nexport const b = a;\n",
  }, ({ ciclos }) => assert.deepEqual(ciclos, [['src/a.ts', 'src/pasta/index.ts']]));
});

test('import citado so em comentario nao vira aresta', () => {
  assert.deepEqual(extrairEspecificadores("// import { x } from './b';\nimport { y } from './c';\n"), ['./c']);
  assert.deepEqual(extrairEspecificadores("/* import { x } from './b'; */\nimport { y } from './c';\n"), ['./c']);
});
