import { describe, expect, it } from 'vitest';
import {
  MENSAGEM_CHAVE_DUPLICADA,
  mensagemCnpjJaCadastrado,
  mensagemCodigoCentroCustoJaCadastrado,
  mensagemCodigoFornecedorJaCadastrado,
  mensagemDuplicidadeCentroCusto,
  mensagemDuplicidadeFornecedor,
  mensagemExclusaoCentroCusto,
  somenteDigitos,
} from '../unicidadeCadastro';

function erro23505(constraint: string, details = 'Key already exists.') {
  return {
    code: '23505',
    message: `duplicate key value violates unique constraint "${constraint}"`,
    details,
  };
}

describe('unicidadeCadastro (VAL-09)', () => {
  it('normaliza CNPJ mascarado para digitos', () => {
    expect(somenteDigitos('12.345.678/0001-90')).toBe('12345678000190');
    expect(somenteDigitos(' 12345678000190 ')).toBe('12345678000190');
    expect(somenteDigitos(null)).toBe('');
  });

  it('cita o fornecedor dono do CNPJ quando o nome e conhecido', () => {
    expect(mensagemCnpjJaCadastrado('Alfa Ltda')).toContain('Alfa Ltda');
    expect(mensagemCnpjJaCadastrado('')).not.toContain('""');
    expect(mensagemCnpjJaCadastrado(null)).toContain('outro fornecedor');
  });

  it('explica o codigo de centro de custo com e sem o nome do dono', () => {
    expect(mensagemCodigoCentroCustoJaCadastrado('CC-001', 'Marketing')).toContain('Marketing');
    expect(mensagemCodigoCentroCustoJaCadastrado('CC-001', null)).toContain('outro centro de custo');
  });

  it('traduz 23505 de CNPJ e de codigo de fornecedor sem vazar o texto do Postgres', () => {
    const cnpj = mensagemDuplicidadeFornecedor(erro23505('uq_fornecedores_tenant_cnpj'));
    expect(cnpj).toBe(mensagemCnpjJaCadastrado());
    expect(cnpj).not.toContain('duplicate key');
    const codigo = mensagemDuplicidadeFornecedor(erro23505('uq_fornecedores_tenant_codigo'));
    expect(codigo).toContain('código único');
    expect(codigo).not.toContain('duplicate key');
  });

  it('reconhece o 23505 de fornecedor pela coluna do Key (tenant_id, coluna) quando o nome do indice some', () => {
    const porCnpj = mensagemDuplicidadeFornecedor(
      erro23505('outro_nome', 'Key (tenant_id, cnpj)=(t1, 12345678000190) already exists.'),
    );
    expect(porCnpj).toBe(mensagemCnpjJaCadastrado());
    const porCodigo = mensagemDuplicidadeFornecedor(
      erro23505('outro_nome', 'Key (tenant_id, codigo)=(t1, FOR-1) already exists.'),
    );
    expect(porCodigo).toBe(mensagemCodigoFornecedorJaCadastrado());
  });

  it('nao reconhece mais os nomes globais antigos, removidos pela migration 20261126180000', () => {
    expect(mensagemDuplicidadeFornecedor(erro23505('fornecedores_cnpj_key'))).toBe(MENSAGEM_CHAVE_DUPLICADA);
    expect(mensagemDuplicidadeFornecedor(erro23505('fornecedores_codigo_key'))).toBe(MENSAGEM_CHAVE_DUPLICADA);
  });

  it('cai na mensagem generica em 23505 de constraint desconhecida', () => {
    expect(mensagemDuplicidadeFornecedor(erro23505('outra_key'))).toBe(MENSAGEM_CHAVE_DUPLICADA);
    expect(mensagemDuplicidadeCentroCusto(erro23505('outra_key'), 'CC-001')).toBe(MENSAGEM_CHAVE_DUPLICADA);
  });

  it('nao intercepta erro que nao e de unicidade', () => {
    expect(mensagemDuplicidadeFornecedor({ code: '42501', message: 'permission denied' })).toBeNull();
    expect(mensagemDuplicidadeFornecedor(new Error('rede caiu'))).toBeNull();
    expect(mensagemDuplicidadeCentroCusto({ code: '22P02' }, 'CC-001')).toBeNull();
    expect(mensagemDuplicidadeFornecedor(null)).toBeNull();
  });

  it('traduz 23505 de cost_centers_code_key com o codigo informado', () => {
    const msg = mensagemDuplicidadeCentroCusto(erro23505('cost_centers_code_key'), 'CC-001');
    expect(msg).toContain('CC-001');
    expect(msg).not.toContain('duplicate key');
  });

  it('traduz o 23505 do indice real por empresa (tenant_id, code) com mensagem de codigo ja existente na empresa', () => {
    const msg = mensagemDuplicidadeCentroCusto(
      {
        code: '23505',
        message: 'duplicate key value violates unique constraint "uq_cost_centers_tenant_code"',
        details: 'Key (tenant_id, code)=(11111111-1111-1111-1111-111111111111, CC-001) already exists.',
      },
      'CC-001',
    );
    expect(msg).toContain('CC-001');
    expect(msg).toMatch(/desta empresa/i);
    expect(msg).not.toBe(MENSAGEM_CHAVE_DUPLICADA);
    expect(msg).not.toContain('duplicate key');
  });

  it('nao afirma que o codigo e unico no sistema inteiro', () => {
    expect(mensagemCodigoCentroCustoJaCadastrado('CC-001', 'Marketing')).not.toMatch(/uma vez no sistema/i);
    expect(mensagemCodigoCentroCustoJaCadastrado('CC-001')).not.toMatch(/uma vez no sistema/i);
    expect(MENSAGEM_CHAVE_DUPLICADA).not.toMatch(/do sistema/i);
  });
});
// QA J9-04: o texto antigo afirmava "Cada CNPJ so pode existir uma vez no
// sistema". Falso: o indice unico e `uq_fornecedores_tenant_cnpj (tenant_id,
// cnpj)` -- por EMPRESA (medido em pg_indexes; nao existe fornecedores_cnpj_key).
// A frase mandava o usuario desistir de um cadastro que o banco aceita, e o
// pre-check sem filtro de empresa vazava a razao social do fornecedor de outra
// empresa do grupo (as policies de `fornecedores` sao por grupo).
describe('mensagemCnpjJaCadastrado - escopo de empresa (QA J9-04)', () => {
  it('nao afirma que o CNPJ e unico no sistema inteiro', () => {
    for (const msg of [mensagemCnpjJaCadastrado('Alfa Ltda'), mensagemCnpjJaCadastrado(null)]) {
      expect(msg).not.toMatch(/uma vez no sistema/i);
    }
  });

  it('diz que o limite e desta empresa, nos dois formatos', () => {
    expect(mensagemCnpjJaCadastrado('Alfa Ltda')).toMatch(/desta empresa/i);
    expect(mensagemCnpjJaCadastrado(null)).toMatch(/desta empresa/i);
  });
});

// IDX-06: excluir centro de custo em uso (FK NO ACTION) devolvia o texto cru do Postgres.
describe('mensagemExclusaoCentroCusto (IDX-06)', () => {
  const fk = (tabela: string) => ({
    code: '23503',
    message: `update or delete on table "cost_centers" violates foreign key constraint "x_fkey" on table "${tabela}"`,
    details: `Key (id)=(1) is still referenced from table "${tabela}".`,
  });

  it('diz quem usa o centro e sugere desativar, sem texto cru do Postgres', () => {
    const msg = mensagemExclusaoCentroCusto(fk('solicitacoes'));
    expect(msg).toContain('solicitações');
    expect(msg).toMatch(/Desative/);
    expect(msg).not.toContain('violates foreign key');
  });

  it('cobre pagamentos, orcamentos e regras de aprovacao', () => {
    expect(mensagemExclusaoCentroCusto(fk('pagamentos'))).toContain('pagamentos');
    expect(mensagemExclusaoCentroCusto(fk('department_budgets'))).toContain('orçamentos');
    expect(mensagemExclusaoCentroCusto(fk('approval_rules'))).toContain('regras de aprovação');
  });

  it('trata o vinculo pai/filho do proprio cost_centers', () => {
    expect(mensagemExclusaoCentroCusto(fk('cost_centers'))).toMatch(/pai de outros/);
  });

  it('ignora erros que nao sao 23503', () => {
    expect(mensagemExclusaoCentroCusto({ code: '42501', message: 'permission denied' })).toBeNull();
    expect(mensagemExclusaoCentroCusto(new Error('falha'))).toBeNull();
  });
});
