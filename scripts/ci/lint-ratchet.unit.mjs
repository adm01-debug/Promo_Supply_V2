import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  avaliar,
  contarAvisos,
  contarErros,
  lerBaseline,
  principal,
  serializarBaseline,
} from './lint-ratchet.mjs';

/** Relatorio no formato do `eslint -f json` (so os campos que o script le). */
function relatorio(pares) {
  return pares.map(([warningCount, errorCount = 0]) => ({
    filePath: `/repo/src/a${warningCount}.tsx`,
    warningCount,
    errorCount,
    messages: [],
  }));
}

function comTemp(fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'lint-ratchet-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('contarAvisos soma os warningCount do relatorio', () => {
  assert.equal(contarAvisos(relatorio([[3], [0], [4]])), 7);
  assert.equal(contarAvisos([]), 0);
  assert.equal(contarErros(relatorio([[3, 2], [0, 1]])), 3);
});

test('contarAvisos recusa relatorio fora do formato', () => {
  assert.throws(() => contarAvisos({}), /nao e uma lista/);
  assert.throws(() => contarAvisos([{ filePath: 'x' }]), /warningCount/);
});

test('lerBaseline exige inteiro >= 0', () => {
  assert.equal(lerBaseline('{"avisos": 727}'), 727);
  assert.throws(() => lerBaseline('{"avisos": -1}'), /avisos/);
  assert.throws(() => lerBaseline('{"avisos": "727"}'), /avisos/);
  assert.throws(() => lerBaseline('{}'), /avisos/);
});

test('avaliar: subiu reprova, igual passa, desceu passa e pede baseline novo', () => {
  assert.deepEqual(avaliar(728, 727), { situacao: 'subiu', codigo: 1, reescrever: false });
  assert.deepEqual(avaliar(727, 727), { situacao: 'igual', codigo: 0, reescrever: false });
  assert.deepEqual(avaliar(700, 727), { situacao: 'desceu', codigo: 0, reescrever: true });
});

test('principal reprova quando o numero de avisos sobe, sem tocar no baseline', () => {
  comTemp((dir) => {
    const entrada = path.join(dir, 'lint.json');
    const baseline = path.join(dir, 'baseline.json');
    writeFileSync(entrada, JSON.stringify(relatorio([[5], [3]])));
    writeFileSync(baseline, serializarBaseline(7));
    assert.equal(principal(['--input', entrada, '--baseline', baseline]), 1);
    assert.equal(lerBaseline(readFileSync(baseline, 'utf8')), 7);
  });
});

test('principal passa e mantem o baseline quando o numero e igual', () => {
  comTemp((dir) => {
    const entrada = path.join(dir, 'lint.json');
    const baseline = path.join(dir, 'baseline.json');
    writeFileSync(entrada, JSON.stringify(relatorio([[4], [3]])));
    writeFileSync(baseline, serializarBaseline(7));
    assert.equal(principal(['--input', entrada, '--baseline', baseline]), 0);
    assert.equal(lerBaseline(readFileSync(baseline, 'utf8')), 7);
  });
});

test('principal reescreve o baseline quando o numero cai', () => {
  comTemp((dir) => {
    const entrada = path.join(dir, 'lint.json');
    const baseline = path.join(dir, 'baseline.json');
    writeFileSync(entrada, JSON.stringify(relatorio([[2]])));
    writeFileSync(baseline, serializarBaseline(7));
    assert.equal(principal(['--input', entrada, '--baseline', baseline]), 0);
    assert.equal(lerBaseline(readFileSync(baseline, 'utf8')), 2);
  });
});

test('--sem-escrita nao mexe no arquivo quando o numero cai', () => {
  comTemp((dir) => {
    const entrada = path.join(dir, 'lint.json');
    const baseline = path.join(dir, 'baseline.json');
    writeFileSync(entrada, JSON.stringify(relatorio([[2]])));
    writeFileSync(baseline, serializarBaseline(7));
    assert.equal(principal(['--input', entrada, '--baseline', baseline, '--sem-escrita']), 0);
    assert.equal(lerBaseline(readFileSync(baseline, 'utf8')), 7);
  });
});

test('fail-closed: relatorio ausente ou invalido sai 2', () => {
  comTemp((dir) => {
    const baseline = path.join(dir, 'baseline.json');
    writeFileSync(baseline, serializarBaseline(7));
    assert.equal(principal(['--input', path.join(dir, 'nao-existe.json'), '--baseline', baseline]), 2);
    const quebrado = path.join(dir, 'quebrado.json');
    writeFileSync(quebrado, 'nao e json');
    assert.equal(principal(['--input', quebrado, '--baseline', baseline]), 2);
    assert.equal(principal([]), 2);
  });
});

test('fail-closed: baseline ausente sai 2', () => {
  comTemp((dir) => {
    const entrada = path.join(dir, 'lint.json');
    writeFileSync(entrada, JSON.stringify(relatorio([[1]])));
    assert.equal(principal(['--input', entrada, '--baseline', path.join(dir, 'nao-existe.json')]), 2);
  });
});

test('o baseline versionado do repo e legivel pelo script', () => {
  const arquivo = path.join(import.meta.dirname, 'lint-ratchet.baseline.json');
  assert.ok(lerBaseline(readFileSync(arquivo, 'utf8')) >= 0);
});
