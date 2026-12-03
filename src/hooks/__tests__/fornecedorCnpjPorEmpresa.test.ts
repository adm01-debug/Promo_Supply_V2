import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// QA J9-04: antes do insert, `createFornecedor` consultava
// `fornecedores.cnpj` SEM filtro de empresa e abortava com a razao social do que
// encontrasse. Como as tres policies de `fornecedores` sao por GRUPO
// (`tenant_in_my_group(tenant_id)`), a consulta alcancava a empresa irma: a
// mensagem VAZAVA o nome do fornecedor de outra empresa, e o cadastro era
// BLOQUEADO mesmo sendo legitimo -- o indice unico e
// `uq_fornecedores_tenant_cnpj (tenant_id, cnpj)`, por empresa.
//
// O pre-check tem de usar o mesmo recorte do indice. Este guard olha a fonte
// porque a consulta e inline na mutation do hook.

const FONTE = readFileSync(join(process.cwd(), 'src/hooks/useFornecedores.ts'), 'utf-8');

/** O trecho do pre-check de CNPJ, do `somenteDigitos` ate o `maybeSingle()`. */
function trechoDoPreCheck(): string {
  const inicio = FONTE.indexOf('const cnpjDigitos = somenteDigitos(input.cnpj)');
  expect(inicio, 'o pre-check de CNPJ deixou de existir').toBeGreaterThan(-1);
  const fim = FONTE.indexOf('maybeSingle()', inicio);
  expect(fim, 'o pre-check nao termina em maybeSingle()').toBeGreaterThan(inicio);
  return FONTE.slice(inicio, fim);
}

describe('pre-check de CNPJ do fornecedor e por empresa (QA J9-04)', () => {
  it('filtra por tenant_id junto com o cnpj', () => {
    const trecho = trechoDoPreCheck();

    expect(trecho).toMatch(/\.eq\(\s*'cnpj'/);
    expect(trecho).toMatch(/\.eq\(\s*'tenant_id'/);
  });

  it('nao consulta sem empresa resolvida', () => {
    expect(trechoDoPreCheck()).toMatch(/if\s*\(\s*cnpjDigitos\s*&&\s*tenantId\s*\)/);
  });
});
