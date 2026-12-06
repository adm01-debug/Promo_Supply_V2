import { describe, expect, it } from 'vitest';
import {
  acaoDaLinha, diferencasEntre, filtrarTrilha, identificacaoDoPagamento, objetoDoSnapshot,
  ordenarTrilha, resumoTrilha, ROTULO_ACAO, valorDoPagamento,
  type TrilhaRow,
} from '../trilhaFinanceira';

const linha = (over: Partial<TrilhaRow> = {}): TrilhaRow => ({
  id: 'id-1',
  entity_type: 'pagamento',
  entity_id: '11111111-2222-3333-4444-555555555555',
  action: 'UPDATE',
  old_data: { numero: 'PG-001', valor: 100, status: 'pendente' },
  new_data: { numero: 'PG-001', valor: 150, status: 'aprovado' },
  user_id: 'user-a',
  ip_address: '10.0.0.1',
  created_at: '2026-12-01T10:00:00Z',
  ...over,
});

describe('objetoDoSnapshot', () => {
  it('aceita objeto', () => {
    expect(objetoDoSnapshot({ a: 1 })).toEqual({ a: 1 });
  });
  it('recusa null, array, numero e string', () => {
    expect(objetoDoSnapshot(null)).toBeNull();
    expect(objetoDoSnapshot([1, 2])).toBeNull();
    expect(objetoDoSnapshot(7)).toBeNull();
    expect(objetoDoSnapshot('x')).toBeNull();
  });
});

describe('acaoDaLinha', () => {
  it('reconhece as tres operacoes do gatilho', () => {
    expect(acaoDaLinha({ action: 'INSERT' })).toBe('INSERT');
    expect(acaoDaLinha({ action: 'update' })).toBe('UPDATE');
    expect(acaoDaLinha({ action: 'DELETE' })).toBe('DELETE');
  });
  it('cai em OUTRA quando a acao nao e conhecida', () => {
    expect(acaoDaLinha({ action: 'TRUNCATE' })).toBe('OUTRA');
    expect(acaoDaLinha({ action: '' })).toBe('OUTRA');
    expect(ROTULO_ACAO.OUTRA).toBe('Nao identificada');
  });
});

describe('identificacaoDoPagamento', () => {
  it('usa o numero do snapshot novo', () => {
    expect(identificacaoDoPagamento(linha())).toBe('PG-001');
  });
  it('cai no snapshot antigo quando a linha e DELETE', () => {
    expect(identificacaoDoPagamento(linha({ new_data: null }))).toBe('PG-001');
  });
  it('cai no inicio do id quando nao ha numero', () => {
    expect(identificacaoDoPagamento(linha({ old_data: null, new_data: {} }))).toBe('#11111111');
  });
  it('nao usa numero vazio', () => {
    expect(identificacaoDoPagamento(linha({ old_data: null, new_data: { numero: '   ' } }))).toBe('#11111111');
  });
});

describe('valorDoPagamento', () => {
  it('le numero', () => {
    expect(valorDoPagamento(linha())).toBe(150);
  });
  it('le numeric vindo como texto', () => {
    expect(valorDoPagamento(linha({ new_data: { valor: '99.5' } }))).toBe(99.5);
  });
  it('cai no antigo no DELETE', () => {
    expect(valorDoPagamento(linha({ new_data: null }))).toBe(100);
  });
  it('devolve null sem valor utilizavel', () => {
    expect(valorDoPagamento(linha({ old_data: null, new_data: { valor: 'abc' } }))).toBeNull();
  });
});

describe('diferencasEntre', () => {
  it('lista apenas o que mudou', () => {
    const difs = diferencasEntre(linha().old_data, linha().new_data);
    expect(difs.map((d) => d.campo).sort()).toEqual(['status', 'valor']);
    const valor = difs.find((d) => d.campo === 'valor');
    expect(valor?.de).toBe('100');
    expect(valor?.para).toBe('150');
  });
  it('ignora ruido tecnico', () => {
    const difs = diferencasEntre(
      { updated_at: 'a', tenant_id: 't1', created_by: 'u1', id: 'x', valor: 1 },
      { updated_at: 'b', tenant_id: 't2', created_by: 'u2', id: 'y', valor: 1 },
    );
    expect(difs).toHaveLength(0);
  });
  it('mascara dados bancarios sem expor conteudo', () => {
    const difs = diferencasEntre(
      { dados_bancarios: { agencia: '1234', conta: '55555-6' } },
      { dados_bancarios: { agencia: '9999', conta: '11111-1' } },
    );
    expect(difs).toHaveLength(1);
    expect(difs[0].mascarado).toBe(true);
    expect(difs[0].de).toBeNull();
    expect(difs[0].para).toBeNull();
    expect(JSON.stringify(difs)).not.toContain('55555-6');
  });
  it('no INSERT mostra os campos preenchidos', () => {
    const difs = diferencasEntre(null, { numero: 'PG-009', valor: 10, observacoes: null });
    expect(difs.map((d) => d.campo).sort()).toEqual(['numero', 'valor']);
    expect(difs.find((d) => d.campo === 'numero')?.de).toBeNull();
  });
  it('no DELETE mostra o que havia', () => {
    const difs = diferencasEntre({ numero: 'PG-009', status: 'pago' }, null);
    expect(difs.map((d) => d.campo).sort()).toEqual(['numero', 'status']);
    expect(difs.find((d) => d.campo === 'status')?.para).toBeNull();
  });
  it('trata vazio como ausente e nao inventa diferenca', () => {
    expect(diferencasEntre({ observacoes: null }, { observacoes: null })).toHaveLength(0);
  });
  it('usa o rotulo em portugues e o nome cru quando desconhecido', () => {
    const difs = diferencasEntre({ valor: 1, campo_novo: 'a' }, { valor: 2, campo_novo: 'b' });
    expect(difs.find((d) => d.campo === 'valor')?.rotulo).toBe('Valor');
    expect(difs.find((d) => d.campo === 'campo_novo')?.rotulo).toBe('campo_novo');
  });
  it('nao quebra com snapshot invalido', () => {
    expect(diferencasEntre('texto', 42)).toHaveLength(0);
  });
});

describe('resumoTrilha', () => {
  it('conta por acao, autores distintos e o registro mais recente', () => {
    const r = resumoTrilha([
      linha({ id: '1', action: 'INSERT', created_at: '2026-12-01T10:00:00Z', user_id: 'a' }),
      linha({ id: '2', action: 'UPDATE', created_at: '2026-12-03T10:00:00Z', user_id: 'a' }),
      linha({ id: '3', action: 'DELETE', created_at: '2026-12-02T10:00:00Z', user_id: 'b' }),
      linha({ id: '4', action: 'UPDATE', created_at: '2026-12-02T11:00:00Z', user_id: null }),
    ]);
    expect(r).toEqual({
      total: 4, criados: 1, alterados: 2, excluidos: 1, autores: 2,
      ultimoRegistro: '2026-12-03T10:00:00Z',
    });
  });
  it('devolve zeros sem linha', () => {
    expect(resumoTrilha([])).toEqual({
      total: 0, criados: 0, alterados: 0, excluidos: 0, autores: 0, ultimoRegistro: null,
    });
  });
  it('ignora data invalida no ultimo registro', () => {
    expect(resumoTrilha([linha({ created_at: 'nao-e-data' })]).ultimoRegistro).toBeNull();
  });
});

describe('ordenarTrilha', () => {
  it('ordena do mais novo para o mais antigo sem mutar a entrada', () => {
    const entrada = [
      linha({ id: 'a', created_at: '2026-12-01T10:00:00Z' }),
      linha({ id: 'b', created_at: '2026-12-05T10:00:00Z' }),
    ];
    expect(ordenarTrilha(entrada).map((l) => l.id)).toEqual(['b', 'a']);
    expect(entrada.map((l) => l.id)).toEqual(['a', 'b']);
  });
});

describe('filtrarTrilha', () => {
  const linhas = [
    linha({ id: '1', new_data: { numero: 'PG-100' }, ip_address: '10.0.0.9', user_id: 'u1' }),
    linha({ id: '2', new_data: { numero: 'PG-200' }, ip_address: null, user_id: 'u2' }),
  ];
  const nomes = { u1: 'Maria Souza', u2: 'Joao Lima' };

  it('devolve tudo com termo vazio', () => {
    expect(filtrarTrilha(linhas, '   ', nomes)).toHaveLength(2);
  });
  it('acha por numero do pagamento', () => {
    expect(filtrarTrilha(linhas, 'pg-200', nomes).map((l) => l.id)).toEqual(['2']);
  });
  it('acha por autor', () => {
    expect(filtrarTrilha(linhas, 'maria', nomes).map((l) => l.id)).toEqual(['1']);
  });
  it('acha por IP', () => {
    expect(filtrarTrilha(linhas, '10.0.0.9', nomes).map((l) => l.id)).toEqual(['1']);
  });
  it('nao quebra sem mapa de nomes', () => {
    expect(filtrarTrilha(linhas, 'PG-100').map((l) => l.id)).toEqual(['1']);
  });
});
