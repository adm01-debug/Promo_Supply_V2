import { describe, expect, it } from 'vitest';
import {
  ITENS_HOMOLOGACAO,
  avisoDeHomologacao,
  PROVISORIO_LIMITE,
  desfechoPermitido,
  fornecedorLiberado,
  inicioDoProvisorio,
  itensPendentes,
  motivoBloqueioHomologacao,
  podeHomologar,
  provisorioVencido,
  type LinhaChecklist,
} from '../homologacao';

/** Checklist com todos os itens conferidos com o mesmo resultado. */
const checklist = (resultado: string): LinhaChecklist[] =>
  ITENS_HOMOLOGACAO.map((i) => ({ item: i.chave, resultado }));

const todosAprovados = checklist('aprovado');

describe('RB-020 checklist de homologacao', () => {
  it('checklist incompleto nao deixa aprovar', () => {
    const linhas: LinhaChecklist[] = [{ item: 'receita', resultado: 'aprovado' }];

    expect(podeHomologar(linhas)).toBe(false);
    expect(desfechoPermitido(linhas)).toBeNull();
    expect(itensPendentes(linhas)).toHaveLength(ITENS_HOMOLOGACAO.length - 1);
    expect(motivoBloqueioHomologacao(linhas)).toContain('Escavador');
  });

  it('checklist completo e sem reprovacao libera homologado', () => {
    expect(podeHomologar(todosAprovados)).toBe(true);
    expect(desfechoPermitido(todosAprovados)).toBe('homologado');
    expect(motivoBloqueioHomologacao(todosAprovados)).toBeNull();
  });

  it('item reprovado forca nao homologado mesmo faltando conferir o resto', () => {
    const linhas: LinhaChecklist[] = [{ item: 'escavador', resultado: 'reprovado' }];

    expect(desfechoPermitido(linhas)).toBe('nao_homologado');
    expect(podeHomologar(linhas)).toBe(false);
    expect(motivoBloqueioHomologacao(linhas)).toContain('Escavador');
  });

  it('item dispensado conta como conferido', () => {
    const linhas = checklist('nao_se_aplica');

    expect(podeHomologar(linhas)).toBe(true);
  });

  it('provisorio com valor acima de R$ 5.000 nao libera (RN-22)', () => {
    const provisorio = {
      desfecho: 'provisorio',
      provisorio_limite: PROVISORIO_LIMITE,
      provisorio_expira_em: '2026-12-31',
    };

    expect(fornecedorLiberado(provisorio, 4999.99, '2026-12-20')).toBe(true);
    expect(fornecedorLiberado(provisorio, 5000, '2026-12-20')).toBe(true);
    expect(fornecedorLiberado(provisorio, 5000.01, '2026-12-20')).toBe(false);
  });

  it('provisorio vencido para de liberar', () => {
    const provisorio = {
      desfecho: 'provisorio',
      provisorio_limite: 5000,
      provisorio_expira_em: '2026-12-01',
    };

    expect(provisorioVencido(provisorio, '2026-12-02')).toBe(true);
    expect(fornecedorLiberado(provisorio, 100, '2026-12-02')).toBe(false);
    expect(fornecedorLiberado(provisorio, 100, '2026-11-30')).toBe(true);
  });

  it('homologado libera qualquer valor e nao homologado nunca', () => {
    expect(fornecedorLiberado({ desfecho: 'homologado' }, 1_000_000)).toBe(true);
    expect(fornecedorLiberado({ desfecho: 'nao_homologado' }, 1)).toBe(false);
    expect(fornecedorLiberado(null, 1)).toBe(false);
  });

  it('provisorio nasce com validade de 15 dias', () => {
    // Compara datas de calendario em UTC, nao instantes: `inicioDoProvisorio`
    // devolve AAAA-MM-DD, e a fracao do dia ja passada fazia a diferenca em
    // milissegundos arredondar para 14 a qualquer hora depois do meio-dia UTC.
    const dia = (d: Date) => d.toISOString().slice(0, 10);
    const em15Dias = new Date();
    em15Dias.setUTCDate(em15Dias.getUTCDate() + 15);

    expect(inicioDoProvisorio()).toBe(dia(em15Dias));
    expect(provisorioVencido({ desfecho: 'provisorio', provisorio_expira_em: inicioDoProvisorio() })).toBe(false);
    expect(provisorioVencido({ desfecho: 'provisorio', provisorio_expira_em: dia(em15Dias) }, dia(em15Dias))).toBe(false);
  });
});

describe('aviso de homologacao na ordem de compra', () => {
  const provisorio = { desfecho: 'provisorio', provisorio_limite: 3000, provisorio_expira_em: '2999-12-31' };

  it('so o homologado passa sem aviso', () => {
    expect(avisoDeHomologacao({ desfecho: 'homologado' }, 100)).toBeNull();
    expect(avisoDeHomologacao(null, 100)).toContain('sem homologação');
    expect(avisoDeHomologacao({ desfecho: 'nao_homologado' }, 100)).toContain('reprovado');
  });

  it('provisorio vigente avisa o limite e diz quando a ordem passa dele', () => {
    expect(avisoDeHomologacao(provisorio, 3000)).toContain('31/12/2999');
    expect(avisoDeHomologacao(provisorio, 3000)).not.toContain('passa do limite');
    expect(avisoDeHomologacao(provisorio, 3000.01)).toContain('passa do limite');
  });

  it('provisorio sem data de validade conta como vencido', () => {
    expect(avisoDeHomologacao({ desfecho: 'provisorio', provisorio_expira_em: null }, 1)).toContain('vencida');
  });
});
