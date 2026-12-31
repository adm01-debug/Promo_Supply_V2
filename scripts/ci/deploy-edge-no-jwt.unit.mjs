/**
 * Guarda do script de deploy manual de Edge Functions.
 *
 * `deploy_edge_functions_promo_supply.sh` tem um guard que compara
 * `NO_JWT_FUNCTIONS` com as isencoes de `verify_jwt` de `supabase/config.toml`
 * e sai 2 quando divergem — mas esse guard roda ANTES de selecionar as funcoes,
 * entao a divergencia derruba QUALQUER invocacao, inclusive `--only <uma>`.
 *
 * Foi o que aconteceu: o commit que criou o script (d8a07c5, 13/12/2026) tambem
 * adicionou `[functions.sincronizar-cadastros-singu]` e
 * `[functions.sincronizar-produtos-gifts]` ao config.toml com `verify_jwt = false`
 * e nao as colocou na lista. Resultado: o script saiu 2 em TODA invocacao desde
 * que nasceu, e so se descobre tentando publicar.
 *
 * Estes testes fazem a divergencia falhar no CI (`npm run test:scripts`, passo
 * "Suites de scripts/" do guards.yml), em vez de falhar na hora do deploy.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = join(RAIZ, 'deploy_edge_functions_promo_supply.sh');
const CONFIG = join(RAIZ, 'supabase', 'config.toml');
const FUNCOES = join(RAIZ, 'supabase', 'functions');

/**
 * Nomes de um array bash `NOME=( ... )`, em uma ou varias linhas.
 *
 * O fechamento tem de ser um `)` no INICIO de linha: os comentarios dentro de
 * `FUNCTIONS=(` contem parenteses que terminam linha (p.ex. "(service role, sem
 * JWT de usuario)") e um `\)\s*$` cortaria o array ali, lendo so parte dos nomes.
 */
export function arrayDoBash(texto, nome) {
  const umaLinha = new RegExp(`^${nome}=\\(([^\\n]*)\\)\\s*$`, 'm').exec(texto);
  const varias = new RegExp(`^${nome}=\\(\\n([\\s\\S]*?)^\\)`, 'm').exec(texto);
  const corpo = umaLinha ? umaLinha[1] : varias ? varias[1] : null;
  if (corpo === null) throw new Error(`array ${nome} nao encontrado no script`);
  return [...corpo.matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

/** Funcoes que `supabase/config.toml` isenta de `verify_jwt`. */
export function isencoesDoConfig(toml) {
  const nomes = [];
  for (const bloco of toml.matchAll(/\[functions\.([a-z0-9-]+)\]((?:(?!\n\[)[\s\S])*)/g)) {
    if (/verify_jwt\s*=\s*false/.test(bloco[2])) nomes.push(bloco[1]);
  }
  return nomes;
}

/** Pastas de `supabase/functions/` que sao funcao de verdade (tem index.ts). */
export function pastasQueSaoFuncao(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, 'index.ts')))
    .map((d) => d.name);
}

const script = readFileSync(SCRIPT, 'utf8');
const toml = readFileSync(CONFIG, 'utf8');

test('NO_JWT_FUNCTIONS cobre todas as isencoes de verify_jwt do config.toml', () => {
  const lista = new Set(arrayDoBash(script, 'NO_JWT_FUNCTIONS'));
  const isentas = isencoesDoConfig(toml);
  const faltando = isentas.filter((f) => !lista.has(f));
  assert.deepEqual(
    faltando,
    [],
    `config.toml isenta de verify_jwt funcao(oes) fora de NO_JWT_FUNCTIONS: ${faltando.join(', ')}. ` +
      'O guard do script sai 2 antes de publicar qualquer coisa, inclusive com --only.',
  );
});

test('NO_JWT_FUNCTIONS nao inventa isencao que o config.toml nao tem', () => {
  const lista = arrayDoBash(script, 'NO_JWT_FUNCTIONS');
  const isentas = new Set(isencoesDoConfig(toml));
  const sobrando = lista.filter((f) => !isentas.has(f));
  assert.deepEqual(
    sobrando,
    [],
    `NO_JWT_FUNCTIONS tem funcao(oes) que o config.toml nao isenta: ${sobrando.join(', ')}. ` +
      'O deploy manual publicaria sem JWT uma funcao que o gateway deveria proteger.',
  );
});

/**
 * Sem bloco no config.toml em 29/12/2026. No ar, todas exigem login; a omissao nao garante que continue assim,
 * porque publicar sem bloco mantem o valor antigo. Funcao nova entra no config.toml, nao aqui: a lista so encolhe.
 */
const SEM_BLOCO = [
  'admin-usuarios', 'ai-demand-prediction', 'ai-negotiation', 'ai-supplier-risk', 'ai-supplier-suggestion',
  'alert-dispatcher', 'check-approval-escalations', 'check-cotacao-followup', 'check-expiry-alerts',
  'check-sla-alerts', 'cotacao-followup-request', 'erp-credential-encrypt', 'erp-sync', 'escalate-solicitacao',
  'external-db-bridge', 'fiscal-orchestrator', 'generate-contract-pdf', 'guided-buying-ai', 'health-dashboard',
  'maintain-partitions', 'migrate-storage-paths', 'process-invoice-idp', 'process-solicitacao-neural',
  'punchout-encrypt', 'punchout-setup', 'security-event', 'send-push-notification', 'spot-proxy', 'weekly-report',
  'weekly-summary-report', 'workflow-engine', 'xbz-proxy', 'xbz-sync-pedidos',
];

test('funcao publicada precisa de bloco no config.toml', () => {
  const declaradas = new Set([...toml.matchAll(/^\[functions\.([a-z0-9-]+)\]/gm)].map((m) => m[1]));
  const publicadas = arrayDoBash(script, 'FUNCTIONS');
  const acusadas = publicadas.filter((f) => !declaradas.has(f) && !SEM_BLOCO.includes(f));
  assert.deepEqual(
    acusadas,
    [],
    `funcao(oes) publicada(s) sem [functions.<nome>] em supabase/config.toml: ${acusadas.join(', ')}. ` +
      'Declare verify_jwt: true, ou false com o motivo.',
  );
  const vencidas = SEM_BLOCO.filter((f) => declaradas.has(f) || !publicadas.includes(f));
  assert.deepEqual(vencidas, [], `ja declarada(s) ou retirada(s): tire de SEM_BLOCO: ${vencidas.join(', ')}`);
});

test('FUNCTIONS=( cobre toda pasta de supabase/functions que tem index.ts', () => {
  const lista = new Set(arrayDoBash(script, 'FUNCTIONS'));
  const reais = pastasQueSaoFuncao(FUNCOES);
  const faltando = reais.filter((f) => !lista.has(f));
  assert.deepEqual(faltando, [], `funcao(oes) no repo e fora da lista do script: ${faltando.join(', ')}`);
});

test('FUNCTIONS=( nao lista pasta que nao e funcao', () => {
  const lista = arrayDoBash(script, 'FUNCTIONS');
  const reais = new Set(pastasQueSaoFuncao(FUNCOES));
  const fantasmas = lista.filter((f) => !reais.has(f));
  assert.deepEqual(fantasmas, [], `lista do script cita pasta sem index.ts: ${fantasmas.join(', ')}`);
});

test('nenhuma funcao bloqueada entra na lista de deploy', () => {
  const bloqueadas = new Set(arrayDoBash(script, 'BLOCKED_FUNCTIONS'));
  const lista = arrayDoBash(script, 'FUNCTIONS');
  const vazadas = lista.filter((f) => bloqueadas.has(f));
  assert.deepEqual(vazadas, [], `funcao bloqueada na lista de deploy: ${vazadas.join(', ')}`);
});

test('arrayDoBash le array de uma linha e de varias', () => {
  assert.deepEqual(arrayDoBash('X=("a" "b")\n', 'X'), ['a', 'b']);
  assert.deepEqual(arrayDoBash('Y=(\n  "a"\n  "b"\n)\n', 'Y'), ['a', 'b']);
  assert.throws(() => arrayDoBash('Z=1\n', 'Z'), /array Z nao encontrado/);
});

test('isencoesDoConfig so pega bloco com verify_jwt = false', () => {
  const amostra = [
    '[functions.a]',
    'verify_jwt = false',
    '',
    '[functions.b]',
    'verify_jwt = true',
    '',
    '[functions.c]',
    'import_map = "./x.json"',
    '',
  ].join('\n');
  assert.deepEqual(isencoesDoConfig(amostra), ['a']);
});
