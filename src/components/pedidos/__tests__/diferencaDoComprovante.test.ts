import { describe, it, expect } from 'vitest';
import { diferencaDoComprovante, parcelasComDiferenca } from '../diferencaDoComprovante';

// `Intl.NumberFormat('pt-BR', {style:'currency'})` separa "R$" do numero com espaco NAO
// separavel (U+00A0); comparar com espaco comum reprova por um byte invisivel.
const E = '\u00a0';

describe('diferenca entre o pago e o solicitado no comprovante', () => {
  it('valores iguais nao geram aviso', () => {
    const d = diferencaDoComprovante(1000, 1000);
    expect(d).toEqual({ situacao: 'igual', diferenca: 0, texto: null });
  });

  it('pagamento a menor diz quanto falta e quanto foi pedido', () => {
    const d = diferencaDoComprovante(987.65, 1000);
    expect(d.situacao).toBe('a_menor');
    expect(d.diferenca).toBeCloseTo(12.35, 2);
    expect(d.texto).toBe(`Pago R$${E}12,35 a MENOS que os R$${E}1.000,00 pedidos nesta parcela.`);
  });

  it('pagamento a maior tambem e sinalizado', () => {
    const d = diferencaDoComprovante(1100, 1000);
    expect(d.situacao).toBe('a_maior');
    expect(d.diferenca).toBeCloseTo(100, 2);
    expect(d.texto).toBe(`Pago R$${E}100,00 a MAIS que os R$${E}1.000,00 pedidos nesta parcela.`);
  });

  it('diferenca abaixo de meio centavo e ruido de float, nao divergencia', () => {
    expect(diferencaDoComprovante(0.1 + 0.2, 0.3).situacao).toBe('igual');
    expect(diferencaDoComprovante(1000.004, 1000).situacao).toBe('igual');
  });

  it('um centavo ja e divergencia', () => {
    expect(diferencaDoComprovante(999.99, 1000).situacao).toBe('a_menor');
    expect(diferencaDoComprovante(999.99, 1000).texto).toContain(`R$${E}0,01 a MENOS`);
  });

  it('comprovante sem valor_solicitado nao inventa divergencia', () => {
    expect(diferencaDoComprovante(1000, null).situacao).toBe('igual');
    expect(diferencaDoComprovante(1000, undefined).texto).toBeNull();
    expect(diferencaDoComprovante(null, 1000).situacao).toBe('igual');
    expect(diferencaDoComprovante(1000, Number.NaN).situacao).toBe('igual');
  });

  it('conta quantas parcelas sairam diferentes do pedido', () => {
    expect(
      parcelasComDiferenca([
        { valor: 1000, valor_solicitado: 1000 },
        { valor: 900, valor_solicitado: 1000 },
        { valor: 1200, valor_solicitado: 1000 },
        { valor: 500, valor_solicitado: null },
      ]),
    ).toBe(2);
    expect(parcelasComDiferenca([])).toBe(0);
  });
});
