import { describe, it, expect } from 'vitest';
import { escapeCSV } from '../exportData';

// E098 — OWASP CSV injection. Um nome de fornecedor ou observação começando com
// `=`, `+`, `-` ou `@` vira FÓRMULA ao abrir no Excel/LibreOffice. Os exportadores
// que montam CSV na mão (pagamentos, buyer, telemetria, health) precisam passar
// por aqui em vez de juntar o campo cru com `;`.
const MALICIOSO = '=cmd|\' /C calc\'!A0';

describe('escapeCSV — injeção de fórmula', () => {
  it('neutraliza "=" no início', () => {
    expect(escapeCSV(MALICIOSO)).toBe(`"\t${MALICIOSO}"`);
  });

  it('neutraliza "+", "-" e "@" no início', () => {
    for (const c of ['+', '-', '@']) {
      const entrada = `${c}1+1`;
      expect(escapeCSV(entrada).startsWith('"\t')).toBe(true);
    }
  });

  it('neutraliza "=" também com separador ponto e vírgula', () => {
    expect(escapeCSV(MALICIOSO, ';')).toBe(`"\t${MALICIOSO}"`);
  });

  it('texto comum não ganha prefixo nem aspas', () => {
    expect(escapeCSV('Fornecedor XYZ')).toBe('Fornecedor XYZ');
  });

  it('aspas são duplicadas', () => {
    expect(escapeCSV('diz "oi"')).toBe('"diz ""oi"""');
  });

  it('separador ";" força aspas mesmo sem vírgula', () => {
    expect(escapeCSV('a;b', ';')).toBe('"a;b"');
  });
});