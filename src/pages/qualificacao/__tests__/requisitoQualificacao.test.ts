import { describe, expect, it } from 'vitest';
import {
  CATEGORIA_PADRAO, PESO_MAXIMO, REQUISITO_NOVO, VALIDADE_MAXIMA_DIAS,
  aplicacaoCurta, efeitoDaDesativacao, erroDoRequisito, paraOBanco, paraOFormulario, pesoPorTipo,
  type FormularioRequisito, type RequisitoDoBanco,
} from '../requisitoQualificacao';

const valido = (extra: Partial<FormularioRequisito> = {}): FormularioRequisito => ({
  ...REQUISITO_NOVO,
  name: 'Certidão Federal',
  ...extra,
});

const linha = (extra: Partial<RequisitoDoBanco> = {}): RequisitoDoBanco => ({
  id: 'req-1',
  name: 'Certidão Federal',
  description: null,
  category: 'fiscal',
  is_mandatory: true,
  is_active: true,
  weight: 20,
  validity_days: 90,
  applies_to_types: ['nacional', 'local'],
  ...extra,
});

describe('erroDoRequisito', () => {
  it('aceita o formulário preenchido', () => {
    expect(erroDoRequisito(valido())).toBeNull();
  });

  it('cobra nome com pelo menos 3 caracteres', () => {
    expect(erroDoRequisito(valido({ name: 'AB' }))).toMatch(/pelo menos 3/);
  });

  it('recusa nome repetido, porque o banco não tem UNIQUE e o peso dobraria', () => {
    const erro = erroDoRequisito(valido({ name: ' certidão federal ' }), [
      { id: 'outro', name: 'Certidão Federal' },
    ]);
    expect(erro).toMatch(/Já existe/);
  });

  it('não acusa repetição contra o próprio requisito em edição', () => {
    const erro = erroDoRequisito(
      valido({ name: 'Certidão Federal' }),
      [{ id: 'req-1', name: 'Certidão Federal' }],
      'req-1',
    );
    expect(erro).toBeNull();
  });

  it('recusa categoria em branco, que é NOT NULL no banco', () => {
    expect(erroDoRequisito(valido({ category: '   ' }))).toMatch(/categoria/i);
  });

  it.each([['0'], ['-5'], [String(PESO_MAXIMO + 1)], ['2,5'], ['2.5']])(
    'recusa peso %s',
    (peso) => {
      expect(erroDoRequisito(valido({ weight: peso }))).toMatch(/peso/i);
    },
  );

  it('aceita validade vazia (coluna fica NULL)', () => {
    expect(erroDoRequisito(valido({ validity_days: '' }))).toBeNull();
  });

  it('recusa validade acima do teto', () => {
    expect(erroDoRequisito(valido({ validity_days: String(VALIDADE_MAXIMA_DIAS + 1) }))).toMatch(/validade/i);
  });

  it('recusa requisito sem tipo: não entraria na nota de ninguém', () => {
    expect(erroDoRequisito(valido({ applies_to_types: [] }))).toMatch(/pelo menos um tipo/);
  });

  it('recusa tipo fora do CHECK de applies_to_types', () => {
    expect(erroDoRequisito(valido({ applies_to_types: ['fabricante'] }))).toMatch(/inválido: fabricante/);
  });
});

describe('paraOBanco', () => {
  it('normaliza texto, troca descrição vazia por NULL e validade vazia por NULL', () => {
    const campos = paraOBanco(valido({
      name: '  Certidão Federal  ',
      description: '   ',
      category: ' fiscal ',
      validity_days: '',
      weight: '25',
    }));
    expect(campos).toMatchObject({
      name: 'Certidão Federal',
      description: null,
      category: 'fiscal',
      validity_days: null,
      weight: 25,
    });
  });

  it('grava os tipos sempre na mesma ordem, não na ordem do clique', () => {
    const campos = paraOBanco(valido({ applies_to_types: ['local', 'nacional'] }));
    expect(campos.applies_to_types).toEqual(['nacional', 'local']);
  });
});

describe('paraOFormulario', () => {
  it('abre a edição já preenchida, com nulos virando campo vazio', () => {
    expect(paraOFormulario(linha({ description: null, validity_days: null }))).toEqual({
      name: 'Certidão Federal',
      description: '',
      category: 'fiscal',
      is_mandatory: true,
      is_active: true,
      weight: '20',
      validity_days: '',
      applies_to_types: ['nacional', 'local'],
    });
  });

  // A coluna e NOT NULL, mas a linha chega de `select('*')` tipado pelo
  // gerador: se o campo vier ausente o formulario nao pode abrir em branco.
  it('usa a categoria padrão quando a linha vem sem categoria', () => {
    expect(paraOFormulario(linha({ category: null as unknown as string })).category).toBe(CATEGORIA_PADRAO);
  });
});

describe('pesoPorTipo', () => {
  it('soma só requisito ativo, obrigatório e do tipo — igual ao denominador da nota', () => {
    const total = pesoPorTipo([
      linha({ id: 'a', weight: 20, applies_to_types: ['nacional', 'local'] }),
      linha({ id: 'b', weight: 30, is_active: false, applies_to_types: ['nacional'] }),
      linha({ id: 'c', weight: 50, is_mandatory: false, applies_to_types: ['nacional'] }),
      linha({ id: 'd', weight: 7, applies_to_types: ['internacional'] }),
      linha({ id: 'e', weight: 99, applies_to_types: ['fabricante'] }),
    ]);
    expect(total).toEqual({ nacional: 20, internacional: 7, local: 20 });
  });

  it('requisito com applies_to_types nulo não pesa para ninguém', () => {
    expect(pesoPorTipo([linha({ applies_to_types: null })])).toEqual({
      nacional: 0, internacional: 0, local: 0,
    });
  });
});

describe('efeitoDaDesativacao', () => {
  it('diz quantos pontos saem e que os documentos continuam guardados', () => {
    const texto = efeitoDaDesativacao(linha({ weight: 20 }), 3);
    expect(texto).toContain('20 ponto(s)');
    expect(texto).toContain('Fabricante, Distribuidora');
    expect(texto).toContain('3 documento(s)');
    expect(texto).toContain('continuam guardados');
  });

  it('avisa quando o requisito não pesa na nota', () => {
    expect(efeitoDaDesativacao(linha({ is_mandatory: false }), 0)).toContain('não pesa na nota');
  });
});

describe('aplicacaoCurta', () => {
  it('traduz os tipos e avisa quando não sobra nenhum válido', () => {
    expect(aplicacaoCurta(['nacional', 'internacional'])).toBe('Fabricante, Importadora');
    expect(aplicacaoCurta(['distribuidor'])).toBe('nenhum tipo');
    expect(aplicacaoCurta(null)).toBe('nenhum tipo');
  });
});
