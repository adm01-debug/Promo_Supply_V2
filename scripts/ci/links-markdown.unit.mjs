import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  alvosRelativos,
  linksQuebrados,
  linksQuebradosDoArquivo,
  principal,
  semBlocosDeCodigo,
} from './links-markdown.mjs';

function comArvore(arquivos, fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'links-md-'));
  try {
    for (const [rel, conteudo] of Object.entries(arquivos)) {
      const destino = path.join(dir, rel);
      mkdirSync(path.dirname(destino), { recursive: true });
      writeFileSync(destino, conteudo);
    }
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('colhe alvo relativo de link inline e de definicao de referencia', () => {
  const md = [
    '[doc](./docs/agentes/banco.md)',
    '[outro](../AGENTS.md "titulo")',
    '[ref]: docs/ci/README.md',
    '[angular](<docs/qa/01-INVENTARIO.md>)',
  ].join('\n');
  assert.deepEqual(
    alvosRelativos(md).map((a) => a.caminho),
    ['./docs/agentes/banco.md', '../AGENTS.md', 'docs/qa/01-INVENTARIO.md', 'docs/ci/README.md'],
  );
});

test('ignora URL, ancora, caminho absoluto e placeholder', () => {
  const md = [
    '[site](https://example.com/a.md)',
    '[mail](mailto:a@b.c)',
    '[secao](#titulo)',
    '[raiz](/docs/x.md)',
    '[tpl](docs/${nome}.md)',
    '[mustache](docs/{{x}}.md)',
    '[var](docs/<nome>.md)',
    '[glob](scripts/ci/*.unit.mjs)',
  ].join('\n');
  assert.deepEqual(alvosRelativos(md), []);
});

test('regex citada em comando nao conta como link', () => {
  const md = "- grep -rhoE '\\.rpc\\(\\s*[\"'`]([a-zA-Z0-9_]+)' src";
  assert.deepEqual(alvosRelativos(md), []);
});

test('bloco de codigo cercado e trecho em crase nao contam', () => {
  const md = ['```sh', '[x](nao-existe.md)', '```', 'texto `[y](tambem-nao.md)` fim'].join('\n');
  assert.deepEqual(alvosRelativos(md), []);
  assert.ok(!semBlocosDeCodigo(md).includes('nao-existe.md'));
});

test('ancora e query saem antes de resolver o arquivo', () => {
  comArvore({ 'a.md': '[x](b.md#secao)\n[y](b.md?v=1)', 'b.md': '# b' }, (dir) => {
    assert.deepEqual(linksQuebradosDoArquivo('a.md', dir), []);
  });
});

test('aponta o alvo inexistente e aceita pasta como alvo', () => {
  comArvore(
    {
      'docs/a.md': '[existe](../AGENTS.md)\n[pasta](./sub)\n[sumiu](./nao-existe.md)',
      'AGENTS.md': '# agentes',
      'docs/sub/b.md': '# b',
    },
    (dir) => {
      assert.deepEqual(linksQuebrados(dir), [{ arquivo: 'docs/a.md', alvo: './nao-existe.md' }]);
      assert.equal(principal(dir), 1);
    },
  );
});

test('alvo citado de proposito nao conta como quebrado', () => {
  comArvore({ 'a.md': '[x](./nao-existe.md)' }, (dir) => {
    const citados = new Map([['a.md', new Set(['./nao-existe.md'])]]);
    assert.deepEqual(
      linksQuebradosDoArquivo('a.md', dir, (p) => readFileSync(p, 'utf8'), citados),
      [],
    );
    assert.equal(linksQuebradosDoArquivo('a.md', dir).length, 1);
  });
});

test('arvore sem link quebrado sai 0', () => {
  comArvore({ 'a.md': '[x](b.md)', 'b.md': '# b' }, (dir) => {
    assert.deepEqual(linksQuebrados(dir), []);
    assert.equal(principal(dir), 0);
  });
});

test('os .md versionados do repositorio nao tem link relativo quebrado', () => {
  assert.equal(principal(), 0);
});
