/**
 * Suite de `contagens-repo.mjs` e da razao dele existir: contagem escrita a mao no
 * `AGENTS.md` fazia duas PRs que nao se tocam colidirem.
 *
 * Medido em 09/12/2026, no repositorio real: as 6 PRs em conflito (#972, #916, #873,
 * #872, #918, #867) tinham o `AGENTS.md` como UNICO arquivo em conflito
 * (`git merge-tree --write-tree --name-only origin/main <pr>`, 6 de 6), porque o
 * `check-agents-md-integrity.mjs` cobrava o numero de migrations declarado na prosa e
 * toda PR de migration era obrigada a reescrever a MESMA linha.
 *
 * O 3o teste daqui reproduz a colisao e prova que ela acaba: dois ramos que adicionam
 * migrations diferentes colidem quando o manual carrega o numero, e fundem limpo quando
 * ele delega a contagem ao script.
 *
 * Roda com `npm run test:scripts` (`node --test scripts/ci/*.unit.mjs`, guards.yml:85).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  arquivosSql, arquivosDeWorkflow, blocosDeConfigToml, contagens, padroesPerigosos, pastasDeEdge,
} from './contagens-repo.mjs';

// Nao se importa `check-agents-md-integrity.mjs` aqui: ele e um script com codigo de topo
// (roda e pode chamar `process.exit()`), o que mataria a suite no meio. O comportamento do
// guard diante da delegacao e testado em `agents-docs-baseline.unit.mjs`, que o executa como
// subprocesso. Aqui so o marcador, que e um literal combinado entre os dois arquivos.
const SCRIPT_CONTAGENS = 'scripts/ci/contagens-repo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function arvore(arquivos) {
  const dir = mkdtempSync(path.join(tmpdir(), 'contagens-'));
  for (const [rel, conteudo] of Object.entries(arquivos)) {
    const abs = path.join(dir, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, conteudo);
  }
  return dir;
}

test('conta migrations, workflows e as ocorrencias dos padroes perigosos', () => {
  const dir = arvore({
    'supabase/migrations/20260101_a.sql': 'create table alfa (id uuid);\ndelete from alfa;\n',
    // Varias formas de escrever a mesma coisa: a prosa que isto substitui contava
    // ocorrencias com `grep -ohiE`, entao a unidade aqui tambem e ocorrencia.
    'supabase/migrations/20260102_b.sql':
      'CREATE TABLE IF NOT EXISTS beta (id uuid);\nCREATE  TABLE gama (id uuid);\nDROP TABLE gama;\nDelete From beta;\n',
    'supabase/migrations/20260103_c.sql': '-- sem nada perigoso\nselect 1;\n',
    'supabase/migrations/nao-e-sql.txt': 'create table ignorada (id uuid);\n',
    '.github/workflows/main.yml': 'name: a\n',
    '.github/workflows/outro.yaml': 'name: b\n',
    '.github/workflows/leiame.md': 'nao e workflow\n',
    // Edge: 3 pastas, 2 com index.ts (a terceira e pasta de apoio, como `_shared`).
    'supabase/functions/uma/index.ts': 'export default 1;\n',
    'supabase/functions/outra/index.ts': 'export default 2;\n',
    'supabase/functions/_shared/x.ts': 'export const x = 1;\n',
    'supabase/config.toml': '[functions.uma]\nverify_jwt = false\n\n[functions.outra]\nverify_jwt = true\n',
  });
  try {
    assert.deepEqual(arquivosSql(path.join(dir, 'supabase/migrations')), [
      '20260101_a.sql',
      '20260102_b.sql',
      '20260103_c.sql',
    ]);
    assert.deepEqual(arquivosDeWorkflow(path.join(dir, '.github/workflows')), ['main.yml', 'outro.yaml']);
    assert.deepEqual(pastasDeEdge(path.join(dir, 'supabase/functions')), { pastas: 3, funcoes: 2 });
    assert.equal(blocosDeConfigToml(path.join(dir, 'supabase/config.toml')), 2);
    assert.deepEqual(contagens(dir), {
      migrations: 3,
      workflows: 2,
      edgePastas: 3,
      edgeFuncoes: 2,
      configTomlBlocos: 2,
      // `alfa` e `gama` (esta com dois espacos); `beta` tem IF NOT EXISTS e nao conta.
      createTableSemIfNotExists: 2,
      deleteFrom: 2,
      dropTable: 1,
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('diretorio inexistente conta zero em vez de estourar', () => {
  const dir = arvore({ 'leiame.md': 'vazio\n' });
  try {
    assert.deepEqual(contagens(dir), {
      migrations: 0,
      workflows: 0,
      edgePastas: 0,
      edgeFuncoes: 0,
      configTomlBlocos: 0,
      createTableSemIfNotExists: 0,
      deleteFrom: 0,
      dropTable: 0,
    });
    assert.deepEqual(padroesPerigosos([]), {
      createTableSemIfNotExists: 0,
      deleteFrom: 0,
      dropTable: 0,
    });
    assert.deepEqual(pastasDeEdge(path.join(dir, 'nao-existe')), { pastas: 0, funcoes: 0 });
    assert.equal(blocosDeConfigToml(path.join(dir, 'nao-existe.toml')), 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('contagem a mao no manual faz duas PRs de migration colidirem; delegada, nao', () => {
  // Reproduz a colisao medida nas 6 PRs reais e prova que a delegacao a desarma.
  // Os dois ramos adicionam migrations DIFERENTES: nao ha motivo tecnico para colidirem.
  const cenario = (manual, bump) => {
    const dir = arvore({
      'AGENTS.md': manual(0),
      'supabase/migrations/20260101_base.sql': 'select 1;\n',
    });
    const git = (...args) =>
      execFileSync(
        'git',
        ['-c', 'user.name=guard', '-c', 'user.email=guard@example.invalid', '-c', 'commit.gpgsign=false', ...args],
        { cwd: dir, encoding: 'utf8', stdio: 'pipe' },
      );
    try {
      git('init', '-q', '-b', 'main');
      git('add', '-A');
      git('commit', '-q', '--no-verify', '-m', 'base');
      for (const [i, ramo] of ['pr-a', 'pr-b'].entries()) {
        git('checkout', '-q', '-b', ramo, 'main');
        writeFileSync(path.join(dir, `supabase/migrations/2026020${i + 1}_${ramo}.sql`), 'select 1;\n');
        // So o cenario "a mao" precisa reescrever o manual: e o guard que obriga.
        if (bump) writeFileSync(path.join(dir, 'AGENTS.md'), manual(i + 1));
        git('add', '-A');
        git('commit', '-q', '--no-verify', '-m', `feat: migration de ${ramo}`);
      }
      const r = execFileSync('git', ['merge-tree', '--write-tree', '--name-only', 'pr-a', 'pr-b'], {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      return { conflitou: false, saida: r };
    } catch (e) {
      // `git merge-tree` sai != 0 quando ha conflito e lista os arquivos na saida.
      return { conflitou: true, saida: String(e.stdout ?? '') };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  const aMao = cenario((n) => `# manual\n\nSao ${1 + n} migrations hoje.\n`, true);
  assert.equal(aMao.conflitou, true, `esperado conflito com a contagem a mao; saida: ${aMao.saida}`);
  assert.match(aMao.saida, /AGENTS\.md/);

  const delegada = cenario(() => '# manual\n\nA contagem sai de `scripts/ci/contagens-repo.mjs`.\n', false);
  assert.equal(delegada.conflitou, false, `esperado merge limpo com a contagem delegada; saida: ${delegada.saida}`);
});

test('o AGENTS.md deste repo nao reintroduz a contagem a mao', () => {
  // Regressao: se alguem voltar a escrever o numero aqui, a colisao volta com ele.
  const agents = readFileSync(path.join(RAIZ, 'AGENTS.md'), 'utf8');
  assert.ok(agents.includes(SCRIPT_CONTAGENS), `AGENTS.md deixou de apontar ${SCRIPT_CONTAGENS}`);
  assert.doesNotMatch(agents, /\d+\s+migrations\s+hoje/i, 'AGENTS.md voltou a escrever o numero de migrations');
  assert.doesNotMatch(
    agents,
    /S[ãa]o\s+\*\*\d+\*\*\s*\n?\s*workflows/i,
    'AGENTS.md voltou a escrever o numero de workflows',
  );
});
