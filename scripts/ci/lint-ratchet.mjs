#!/usr/bin/env node
// Catraca dos avisos do ESLint: o numero pode cair, nunca subir.
//
// `bun run lint` (eslint .) sai 0 com qualquer quantidade de WARNING — so error reprova.
// Medido em 23/12/2026 na main: 727 avisos e 0 erros. Sem teto, cada PR podia somar mais
// alguns e ninguem via; zerar de uma vez nao e opcao (727 avisos = churn em centenas de
// arquivos). A catraca congela o numero de hoje e exige que o proximo seja <=.
//
// O relatorio vem pronto do passo do workflow (`eslint . -f json -o <arquivo>`), como no
// audit-prod.mjs: assim o script nao depende de qual gerenciador instalou o eslint e falha
// fechado se o relatorio nao existir ou nao for JSON.
//
// Quando o numero CAI, reescreve o baseline e avisa — a queda so vira teto novo depois do
// commit do arquivo (no CI o disco do runner e descartado).
//
// Uso: node scripts/ci/lint-ratchet.mjs --input <relatorio.json> [--baseline <arquivo>] [--sem-escrita]

import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BASELINE_PADRAO = path.join(RAIZ, 'scripts/ci/lint-ratchet.baseline.json');

/** Soma os `warningCount` do relatorio JSON do eslint. Lanca se o formato nao for o esperado. */
export function contarAvisos(relatorio) {
  if (!Array.isArray(relatorio)) throw new Error('relatorio do eslint nao e uma lista');
  let avisos = 0;
  for (const arquivo of relatorio) {
    if (!arquivo || typeof arquivo.warningCount !== 'number') {
      throw new Error('entrada do relatorio sem warningCount numerico');
    }
    avisos += arquivo.warningCount;
  }
  return avisos;
}

/** Soma os `errorCount` — usado so para a mensagem; quem reprova erro e o passo `bun run lint`. */
export function contarErros(relatorio) {
  return Array.isArray(relatorio)
    ? relatorio.reduce((total, a) => total + (Number(a?.errorCount) || 0), 0)
    : 0;
}

/** Teto gravado no baseline. Lanca quando o arquivo nao tem um inteiro >= 0 em `avisos`. */
export function lerBaseline(texto) {
  const dados = JSON.parse(texto);
  if (!Number.isInteger(dados?.avisos) || dados.avisos < 0) {
    throw new Error('baseline sem campo `avisos` (inteiro >= 0)');
  }
  return dados.avisos;
}

export function serializarBaseline(avisos) {
  return `${JSON.stringify({ avisos }, null, 2)}\n`;
}

/**
 * Veredito da catraca.
 * `subiu` reprova (codigo 1); `igual` e `desceu` passam, e `desceu` pede baseline novo.
 */
export function avaliar(atual, baseline) {
  if (atual > baseline) return { situacao: 'subiu', codigo: 1, reescrever: false };
  if (atual < baseline) return { situacao: 'desceu', codigo: 0, reescrever: true };
  return { situacao: 'igual', codigo: 0, reescrever: false };
}

export function principal(argv = []) {
  const valor = (flag) => {
    const i = argv.indexOf(flag);
    return i === -1 ? null : argv[i + 1];
  };
  const entrada = valor('--input');
  if (!entrada) {
    console.error('lint-ratchet: uso: node scripts/ci/lint-ratchet.mjs --input <relatorio.json>');
    return 2;
  }
  const arquivoBaseline = valor('--baseline') ?? BASELINE_PADRAO;
  const semEscrita = argv.includes('--sem-escrita');

  let atual;
  let erros;
  try {
    const relatorio = JSON.parse(readFileSync(entrada, 'utf8'));
    atual = contarAvisos(relatorio);
    erros = contarErros(relatorio);
  } catch (e) {
    // Fail-closed: relatorio ausente/invalido significa que o eslint nao rodou como esperado,
    // e catraca que nao leu nada nao pode se declarar OK.
    console.error(`lint-ratchet: relatorio do eslint ilegivel em ${entrada}: ${e.message}`);
    return 2;
  }

  let baseline;
  try {
    baseline = lerBaseline(readFileSync(arquivoBaseline, 'utf8'));
  } catch (e) {
    console.error(`lint-ratchet: baseline ilegivel em ${arquivoBaseline}: ${e.message}`);
    return 2;
  }

  const { situacao, codigo, reescrever } = avaliar(atual, baseline);

  if (situacao === 'subiu') {
    console.error(
      `lint-ratchet: FALHOU — ${atual} aviso(s) do ESLint contra o teto de ${baseline} ` +
        `(+${atual - baseline}). Corrija os avisos novos; o teto so desce.`,
    );
    return codigo;
  }

  if (reescrever) {
    if (!semEscrita) writeFileSync(arquivoBaseline, serializarBaseline(atual));
    const arquivo = path.relative(RAIZ, arquivoBaseline);
    console.log(
      `lint-ratchet: OK — ${atual} aviso(s) (teto era ${baseline}, caiu ${baseline - atual}). ` +
        (semEscrita
          ? `Baixe o teto em ${arquivo} para \`${atual}\` e comite.`
          : `Baseline reescrito em ${arquivo}: comite o arquivo para o teto novo valer.`),
    );
    return codigo;
  }

  console.log(
    `lint-ratchet: OK — ${atual} aviso(s) do ESLint, teto de ${baseline}` +
      (erros > 0 ? ` (${erros} erro(s) — quem reprova erro e o passo de lint)` : ''),
  );
  return codigo;
}

function chamadoDireto() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (chamadoDireto()) {
  process.exit(principal(process.argv.slice(2)));
}
